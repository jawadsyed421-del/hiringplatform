import { createHash } from "node:crypto";
import type { Viewer } from "../auth";
import { Profile } from "../profile/schema";
import { matchScore } from "../match/score";
import { requirements, type Need } from "../match/preview";
import { q } from "./local";

export type Candidate = {
  id: string; user_id: string | null; full_name: string; title: string | null; email: string | null; phone: string | null; linkedin_url: string | null;
  visa_status: string | null; city: string | null; region: string | null; willing_to_relocate: boolean; remote_preference: string | null;
  rate_amount: string | null; rate_period: string | null; rate_currency: string | null; notice_period: string | null;
  created_at: string; has_profile: boolean; profile: Profile;
};
export type Job = {
  id: string; title: string; employer: string; location: string | null; work_mode: string | null; employment_type: string | null;
  pay: string | null; posted_on: string | null; source: string; description: string | null; apply_url: string | null; needs: Need[];
};

const EMPTY: Profile = { summary: "", skills: [], experience: [], education: [], certifications: [] };

/** Every caller passes its own scope: a company, and for candidates their own login. */
export async function candidates(scope: { company_id: string; user_id?: string; id?: string }): Promise<Candidate[]> {
  const rows = await q<Omit<Candidate, "profile" | "has_profile"> & { data: unknown }>(
    `select c.*, p.data from candidates c
     left join lateral (select data from candidate_profiles where candidate_id = c.id order by version desc limit 1) p on true
     where c.company_id = $1 and ($2::text is null or c.user_id::text = $2) and ($3::text is null or c.id::text = $3)
     order by c.created_at desc, c.full_name`, [scope.company_id, scope.user_id ?? null, scope.id ?? null]);
  return rows.map(({ data, ...r }) => ({ ...r, has_profile: data != null, profile: data ? Profile.parse(data) : EMPTY }));
}

export async function jobs(company_id: string, id?: string): Promise<Job[]> {
  const rows = await q<Job & { data: { needs: Need[] } | null }>(
    `select j.*, to_char(j.posted_on,'YYYY-MM-DD') posted_on, r.data from jobs j left join job_requirements r on r.job_id = j.id
     where j.company_id = $1 and j.status='open' and ($2::text is null or j.id::text = $2) order by j.posted_on desc nulls last`, [company_id, id ?? null]);
  return rows.map(({ data, ...r }) => ({ ...r, needs: data?.needs ?? [] }));
}

export function scored(c: Candidate, list: Job[]) {
  return list.map((job) => { const reqs = requirements(c.profile.skills, job.needs, c.profile.experience); return { job, reqs, score: matchScore(reqs) }; })
    .sort((a, b) => b.score - a.score);
}

export const rate = (c: Candidate) => c.rate_amount ? `${c.rate_currency} ${Number(c.rate_amount).toLocaleString("en-US")}/${c.rate_period === "hourly" ? "hr" : "yr"}` : "Not set";
export const place = (c: Candidate) => [c.city, c.region].filter(Boolean).join(", ");

export async function audit(v: Viewer, action: string, table: string, rowId: string) {
  await q("insert into audit_log (company_id,user_id,action,table_name,row_id) values ($1,$2,$3,$4,$5)", [v.company_id, v.id, action, table, rowId]);
}

export async function logUsage(v: Viewer, task: string, u: { input: number; output: number }) {
  await q("insert into ai_usage (company_id,task,model,input_tokens,output_tokens) values ($1,$2,$3,$4,$5)", [v.company_id, task, process.env.AI_MODEL, u.input, u.output]);
}

export async function saveJob(v: Viewer, j: { title: string; employer: string; location: string; description: string; url: string; source: string; needs: Need[] }) {
  const hash = createHash("sha256").update(`${j.title}|${j.employer}|${j.location}`.toLowerCase()).digest("hex");
  const [row] = await q<{ id: string }>(
    `insert into jobs (company_id,title,employer,location,description,apply_url,posted_on,source,dedupe_hash)
     values ($1,$2,$3,$4,$5,$6,current_date,$7,$8)
     on conflict (company_id,dedupe_hash) do update set description=excluded.description, apply_url=excluded.apply_url, status='open' returning id`,
    [v.company_id, j.title, j.employer, j.location, j.description, j.url, j.source, hash]);
  await q("delete from job_requirements where job_id=$1", [row!.id]);
  await q("insert into job_requirements (company_id,job_id,data) values ($1,$2,$3)", [v.company_id, row!.id, JSON.stringify({ needs: j.needs })]);
  await audit(v, "create", "jobs", row!.id);
  return row!.id;
}

export async function logApplication(v: Viewer, candidateId: string, jobId: string, resumeVersionId: string | null, url: string | null) {
  const [existing] = await q<{ id: string }>("select id from applications where candidate_id=$1 and job_id=$2", [candidateId, jobId]);
  if (existing) return existing.id;
  const [row] = await q<{ id: string }>(
    "insert into applications (company_id,candidate_id,job_id,resume_version_id,url) values ($1,$2,$3,$4,$5) returning id",
    [v.company_id, candidateId, jobId, resumeVersionId, url]);
  await q("insert into application_events (company_id,application_id,status) values ($1,$2,'applied')", [v.company_id, row!.id]);
  await audit(v, "create", "applications", row!.id);
  return row!.id;
}

export type Application = { id: string; candidate_id: string; candidate: string; job_id: string; job: string; employer: string; applied_on: string; resume: string | null; status: string;
  /** The latest company reply found in the student's email, e.g. Invited to interview: "Next steps". */
  news: string | null; news_on: string | null };

export async function applications(scope: { company_id: string; candidate_id?: string; status?: string }) {
  return q<Application>(
    `select a.id, a.candidate_id, c.full_name candidate, a.job_id, j.title job, j.employer, to_char(a.applied_on,'YYYY-MM-DD') applied_on,
       a.resume_version_id resume, a.status, n.note news, to_char(n.at,'YYYY-MM-DD') news_on
     from applications a join candidates c on c.id=a.candidate_id join jobs j on j.id=a.job_id
     left join lateral (select e.note, e.at from application_events e where e.application_id=a.id and e.source='email' order by e.at desc limit 1) n on true
     where a.company_id=$1 and ($2::text is null or a.candidate_id::text=$2) and ($3::text is null or a.status::text=$3)
     order by a.applied_on desc, j.title`, [scope.company_id, scope.candidate_id ?? null, scope.status ?? null]);
}
