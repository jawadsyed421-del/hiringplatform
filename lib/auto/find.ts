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

export const TAILOR_TOP = 5;
const KEEP_ABOVE = 30;

export type Progress = { candidate_id: string; step: string; found: number; matched: number; tailored: number; real: boolean; error?: string };
export type Run = { status: "running" | "done" | "failed"; payload: Progress; updated_at: string };

export async function lastRun(candidateId: string): Promise<Run | null> {
  const [r] = await q<Run>(
    "select status, payload, updated_at from job_queue where kind='find_jobs' and payload->>'candidate_id'=$1 order by run_after desc limit 1", [candidateId]);
  return r ?? null;
}

/** True when a new search should start: never ran, or the last one finished over a day ago, or stalled. */
export async function due(candidateId: string) {
  const r = await lastRun(candidateId);
  if (!r) return true;
  const age = Date.now() - new Date(r.updated_at).getTime();
  return r.status === "running" ? age > 15 * 60_000 : age > 24 * 3_600_000;
}

const Batch = z.object({ jobs: z.array(z.object({ id: z.string(), needs: z.array(z.object({ label: z.string().max(60), must: z.boolean() })).max(12) })) });

async function saveFound(v: CandidateViewer, p: Posting) {
  const hash = createHash("sha256").update(`${p.title}|${p.employer}|${p.location}`.toLowerCase()).digest("hex");
  const [row] = await q<{ id: string }>(
    `insert into jobs (company_id,title,employer,location,description,apply_url,posted_on,source,dedupe_hash,pay,employment_type,work_mode)
     values ($1,$2,$3,$4,$5,$6,$7,'Adzuna',$8,$9,$10,$11)
     on conflict (company_id,dedupe_hash) do update set apply_url=excluded.apply_url, status='open' returning id`,
    [v.company_id, p.title, p.employer, p.location, p.description, p.url, p.posted, hash, p.pay, p.type, /remote/i.test(`${p.title} ${p.location}`) ? "Remote" : null]);
  return row!.id;
}

/** force: run even if the last search was recent (for example after a new resume). Never runs two at once. */
export async function findJobs(v: CandidateViewer, force = false) {
  const [c] = await candidates({ company_id: v.company_id, user_id: v.id });
  if (!c?.has_profile) return;
  const last = await lastRun(c.id);
  const busy = last?.status === "running" && Date.now() - new Date(last.updated_at).getTime() < 15 * 60_000;
  if (busy || (!force && !(await due(c.id)))) return;
  const progress: Progress = { candidate_id: c.id, step: "Searching for jobs", found: 0, matched: 0, tailored: 0, real: adzunaReady() };
  const [run] = await q<{ id: string }>("insert into job_queue (company_id,kind,payload,status) values ($1,'find_jobs',$2,'running') returning id", [v.company_id, JSON.stringify(progress)]);
  const save = (status = "running") => q("update job_queue set payload=$1, status=$2, updated_at=now() where id=$3", [JSON.stringify(progress), status, run!.id]);

  try {
    // 1. Search. Only the job title, top skills and city are sent to Adzuna.
    if (progress.real) {
      const remote = c.remote_preference === "Remote";
      const where = remote ? "" : [c.city, c.region].filter(Boolean).join(", ");
      const title = c.title || c.profile.experience[0]?.title || c.profile.skills[0]?.name || "";
      const skills = c.profile.skills.slice(0, 2).map((s) => s.name).join(" ");
      const searches = [[`${title}${remote ? " remote" : ""}`, where], [`${skills}${remote ? " remote" : ""}`, where]].filter(([w]) => w!.trim());
      const seen = new Set<string>();
      for (const [what, place] of searches) {
        for (const p of await searchAdzuna(what!, place!, 30)) {
          if (seen.has(p.url)) continue;
          seen.add(p.url);
          await saveFound(v, p);
        }
      }
      progress.found = seen.size;
    }
    progress.step = "Reading what each job asks for";
    await save();

    // 2. Read the requirements of jobs that do not have them yet, 8 ads per AI call.
    if (aiReady()) {
      const unread = await q<{ id: string; text: string }>(
        `select j.id, j.title || ' at ' || j.employer || '. ' || coalesce(j.description,'') text from jobs j
         where j.company_id=$1 and j.status='open' and not exists (select 1 from job_requirements r where r.job_id=j.id) limit 64`, [v.company_id]);
      const names = c.profile.skills.map((s) => s.name);
      for (let i = 0; i < unread.length; i += 8) {
        const part = unread.slice(i, i + 8);
        const out = await generateJSON("job requirements", Batch, batchRequirementsPrompt(part, names), (u) => logUsage(v, "requirements", u));
        for (const j of out.jobs) {
          if (!part.some((x) => x.id === j.id)) continue; // ignore ids the AI made up
          await q("insert into job_requirements (company_id,job_id,data) values ($1,$2,$3)", [v.company_id, j.id, JSON.stringify({ needs: j.needs.map((n) => [n.label, n.must]) })]);
        }
      }
    }

    // 3. Score every open job against this resume and remember the good ones.
    progress.step = "Scoring jobs against your resume";
    await save();
    const list = scored(c, (await jobs(v.company_id)).filter((j) => j.needs.length > 0)).filter((m) => m.score >= KEEP_ABOVE).slice(0, 30);
    for (const m of list) {
      await q(
        `insert into matches (company_id,candidate_id,job_id,score,details) values ($1,$2,$3,$4,$5)
         on conflict (candidate_id,job_id) do update set score=excluded.score, details=excluded.details`,
        [v.company_id, c.id, m.job.id, m.score, JSON.stringify({ requirements: m.reqs })]);
    }
    progress.matched = list.length;

    // 4. Tailor a resume for the best matches that do not have one yet.
    if (aiReady()) {
      const todo = await q<{ job_id: string }>(
        `select job_id from matches m where candidate_id=$1 and not dismissed and resume_version_id is null
           and not exists (select 1 from applications a where a.candidate_id=m.candidate_id and a.job_id=m.job_id)
         order by score desc limit $2`, [c.id, TAILOR_TOP]);
      for (const [n, t] of todo.entries()) {
        progress.step = `Tailoring your resume for job ${n + 1} of ${todo.length}`;
        await save();
        try {
          const version = await createTailoredVersion(v, t.job_id);
          await q("update matches set resume_version_id=$1 where candidate_id=$2 and job_id=$3", [version, c.id, t.job_id]);
          progress.tailored += 1;
        } catch (e) {
          console.error("tailoring failed for one job:", (e as Error).message);
        }
      }
    }
    progress.step = "Done";
    await save("done");
  } catch (e) {
    progress.error = e instanceof Error ? e.message : "The job search failed.";
    progress.step = "Stopped";
    await save("failed");
  }
}
