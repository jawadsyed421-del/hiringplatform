// The automatic part: search real jobs, read what each asks for, score them, and tailor a resume for the best ones.
// Runs in the background after the candidate saves their resume, and again once a day when they visit.
import { createHash } from "node:crypto";
import { z } from "zod";
import type { CandidateViewer } from "../auth";
import { aiReady, generateJSON } from "../ai";
import { batchRequirementsPrompt } from "../ai/prompts/requirements-batch.v1";
import { q } from "../db/local";
import { candidates, jobs, logUsage, scored } from "../db/queries";
import { createTailoredVersion } from "../tailor/run";
import { adzunaReady, type Posting, searchAdzuna } from "./adzuna";
import { searchBoards } from "./boards";

export const TAILOR_TOP = 5;
const KEEP_ABOVE = 30;

export type Progress = { candidate_id: string; step: string; found: number; matched: number; tailored: number; real: boolean; error?: string;
  /** Jobs still waiting to be read; the next run carries on with them. */
  more?: number };

/** Online servers stop work after 300 seconds, so the search plans its time and leaves the rest for next time. */
const READ_FOR = 150_000;
const STOP_BY = 260_000;

/** Waits for the work, or for the time left, whichever comes first. Work that is still running carries on but is not waited for. */
async function within<T>(work: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), Math.max(ms, 0)); });
  try { return await Promise.race([work, late]); } finally { clearTimeout(timer); }
}
export type Run = { status: "running" | "done" | "failed"; payload: Progress; updated_at: string };

export async function lastRun(candidateId: string): Promise<Run | null> {
  const [r] = await q<Run>(
    "select status, payload, updated_at from job_queue where kind='find_jobs' and payload->>'candidate_id'=$1 order by run_after desc limit 1", [candidateId]);
  return r ?? null;
}

/** True when a new search should start: never ran, stalled, the last one left jobs unread, or it finished over a day ago. */
export async function due(candidateId: string) {
  const r = await lastRun(candidateId);
  if (!r) return true;
  const age = Date.now() - new Date(r.updated_at).getTime();
  if (r.status === "running") return age > 15 * 60_000;
  if (r.status === "done" && (r.payload.more ?? 0) > 0) return age > 60_000;
  return age > 24 * 3_600_000;
}

/** Real ads are long and wordy, so long labels are shortened and extra needs dropped rather than rejecting the whole answer. */
const shortLabel = (s: string) => { const t = s.trim(); return t.length <= 60 ? t : t.slice(0, 60).replace(/\s+\S*$/, ""); };
const Batch = z.object({ jobs: z.array(z.object({ id: z.coerce.string(),
  needs: z.array(z.object({ label: z.string().min(1).transform(shortLabel), must: z.boolean() })).transform((n) => n.slice(0, 12)) })) });

/** The part of an ad that says what is needed; company introductions come first and use up the space. */
export function adFocus(text: string, size = 3000) {
  if (text.length <= size) return text;
  const at = text.search(/\b(requirements|qualifications|what you('|’)ll (need|bring)|what we('|’)re looking for|you (have|bring|might be a fit)|about you|who you are|must have|skills)\b/i);
  const start = at > 0 ? Math.max(0, at - 200) : 0;
  return text.slice(start, start + size);
}

async function saveFound(v: CandidateViewer, p: Posting, source: string) {
  const hash = createHash("sha256").update(`${p.title}|${p.employer}|${p.location}`.toLowerCase()).digest("hex");
  const [row] = await q<{ id: string }>(
    `insert into jobs (company_id,title,employer,location,description,apply_url,posted_on,source,dedupe_hash,pay,employment_type,work_mode)
     values ($1,$2,$3,$4,$5,$6,$7,$12,$8,$9,$10,$11)
     on conflict (company_id,dedupe_hash) do update set apply_url=excluded.apply_url, status='open' returning id`,
    [v.company_id, p.title, p.employer, p.location, p.description, p.url, p.posted, hash, p.pay, p.type, /remote/i.test(`${p.title} ${p.location}`) ? "Remote" : null, source]);
  return row!.id;
}

/** force: run even if the last search was recent (for example after a new resume). Never runs two at once. */
export async function findJobs(v: CandidateViewer, force = false) {
  const [c] = await candidates({ company_id: v.company_id, user_id: v.id });
  if (!c?.has_profile) return;
  const last = await lastRun(c.id);
  const busy = last?.status === "running" && Date.now() - new Date(last.updated_at).getTime() < 15 * 60_000;
  if (busy || (!force && !(await due(c.id)))) return;
  const progress: Progress = { candidate_id: c.id, step: "Searching for jobs", found: 0, matched: 0, tailored: 0, real: true };
  const [run] = await q<{ id: string }>("insert into job_queue (company_id,kind,payload,status) values ($1,'find_jobs',$2,'running') returning id", [v.company_id, JSON.stringify(progress)]);
  const save = (status = "running") => q("update job_queue set payload=$1, status=$2, updated_at=now() where id=$3", [JSON.stringify(progress), status, run!.id]);
  const started = Date.now();
  const left = (until: number) => until - (Date.now() - started);

  try {
    // 1. Search. Company career pages (Greenhouse, Lever, Ashby): nothing about the candidate is sent; we download
    //    the companies' open jobs and pick on our side. Adzuna, if its key is set: only title, top skills and city are sent.
    const remote = c.remote_preference === "Remote";
    const title = c.title || c.profile.experience[0]?.title || c.profile.skills[0]?.name || "";
    const seen = new Set<string>();
    // Saved 10 at a time instead of one by one.
    const keepAll = async (list: (Posting & { source?: string })[], source?: string) => {
      const fresh = list.filter((p) => !seen.has(p.url) && seen.add(p.url));
      for (let i = 0; i < fresh.length; i += 10) await Promise.all(fresh.slice(i, i + 10).map((p) => saveFound(v, p, source ?? p.source ?? "Job board")));
    };
    const boards = await searchBoards({
      titles: [...new Set([c.title, ...c.profile.experience.slice(0, 2).map((e) => e.title)].filter((t): t is string => Boolean(t?.trim())))],
      skills: c.profile.skills.slice(0, 10).map((s) => s.name), city: c.city, region: c.region, remoteOnly: remote,
      country: c.rate_currency === "CAD" ? "ca" : c.rate_currency === "USD" ? "us" : null,
    }, 30).catch(() => ({ jobs: [], failed: -1 }));
    await keepAll(boards.jobs);
    if (adzunaReady()) {
      const where = remote ? "" : [c.city, c.region].filter(Boolean).join(", ");
      const skills = c.profile.skills.slice(0, 2).map((s) => s.name).join(" ");
      const searches = [[`${title}${remote ? " remote" : ""}`, where], [`${skills}${remote ? " remote" : ""}`, where]].filter(([w]) => w!.trim());
      for (const [what, place] of searches) {
        await keepAll(await searchAdzuna(what!, place!, 30).catch(() => []), "Adzuna");
      }
    }
    progress.found = seen.size;
    progress.real = seen.size > 0;
    progress.step = "Reading what each job asks for";
    await save();

    // Scores every job read so far and saves the good ones, so matches appear while the rest are still being read.
    const scoreNow = async () => {
      const list = scored(c, (await jobs(v.company_id)).filter((j) => j.needs.length > 0)).filter((m) => m.score >= KEEP_ABOVE).slice(0, 30);
      await Promise.all(list.map((m) => q(
        `insert into matches (company_id,candidate_id,job_id,score,details) values ($1,$2,$3,$4,$5)
         on conflict (candidate_id,job_id) do update set score=excluded.score, details=excluded.details`,
        [v.company_id, c.id, m.job.id, m.score, JSON.stringify({ requirements: m.reqs })])));
      progress.matched = list.length;
    };

    // 2. Read the requirements of jobs that do not have them yet, 6 ads per AI call, for up to READ_FOR.
    if (aiReady()) {
      const unread = await q<{ id: string; text: string }>(
        `select j.id, j.title || ' at ' || j.employer || '. ' || coalesce(j.description,'') text from jobs j
         where j.company_id=$1 and j.status='open' and not exists (select 1 from job_requirements r where r.job_id=j.id)
         order by j.posted_on desc nulls last limit 48`, [v.company_id]);
      const names = c.profile.skills.map((s) => s.name);
      // Groups of 6 ads, 6 groups at a time: fast enough to finish inside the time limit of an online server.
      const groups: (typeof unread)[] = [];
      for (let i = 0; i < unread.length; i += 6) groups.push(unread.slice(i, i + 6).map((j) => ({ ...j, text: adFocus(j.text) })));
      const read = async (part: typeof unread) => {
        // One bad AI answer skips these jobs (they are tried again next run) instead of stopping the whole search.
        const out = await generateJSON("job requirements", Batch, batchRequirementsPrompt(part, names), (u) => logUsage(v, "requirements", u))
          .catch((e) => { console.error("could not read one group of jobs:", (e as Error).message.slice(0, 200)); return null; });
        for (const j of out?.jobs ?? []) {
          if (!part.some((x) => x.id === j.id)) continue; // ignore ids the AI made up
          await q("insert into job_requirements (company_id,job_id,data) values ($1,$2,$3)", [v.company_id, j.id, JSON.stringify({ needs: j.needs.map((n) => [n.label, n.must]) })]);
        }
        if (out) { await scoreNow(); await save(); }
      };
      // Up to 6 groups at a time; a new group only starts while there is time to finish it.
      let next = 0;
      const worker = async () => {
        while (next < groups.length && left(READ_FOR) > 30_000) await read(groups[next++]!);
      };
      await within(Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]), left(READ_FOR));
      const [rest] = await q<{ n: number }>(
        `select count(*)::int n from jobs j where j.company_id=$1 and j.status='open'
           and not exists (select 1 from job_requirements r where r.job_id=j.id)`, [v.company_id]);
      progress.more = rest?.n ?? 0;
    }

    // 3. Score every open job against this resume and remember the good ones.
    progress.step = "Scoring jobs against your resume";
    await save();
    await scoreNow();

    // 4. Tailor a resume for the best matches that do not have one yet.
    if (aiReady()) {
      const todo = await q<{ job_id: string }>(
        `select job_id from matches m where candidate_id=$1 and not dismissed and resume_version_id is null
           and not exists (select 1 from applications a where a.candidate_id=m.candidate_id and a.job_id=m.job_id)
         order by score desc limit $2`, [c.id, TAILOR_TOP]);
      // All at once, and only while time is left; any not finished are tailored on the next run.
      progress.step = `Tailoring your resume for ${todo.length} job${todo.length === 1 ? "" : "s"}`;
      await save();
      if (left(STOP_BY) > 45_000) await within(Promise.all(todo.map(async (t) => {
        try {
          const version = await createTailoredVersion(v, t.job_id);
          await q("update matches set resume_version_id=$1 where candidate_id=$2 and job_id=$3", [version, c.id, t.job_id]);
          progress.tailored += 1;
        } catch (e) {
          console.error("tailoring failed for one job:", (e as Error).message);
        }
      })), left(STOP_BY));
    }
    progress.step = "Done";
    await save("done");
  } catch (e) {
    progress.error = e instanceof Error ? e.message : "The job search failed.";
    progress.step = "Stopped";
    await save("failed");
  }
}
