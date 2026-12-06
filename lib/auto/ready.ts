import { q } from "../db/local";
import { type Candidate, jobs, scored } from "../db/queries";
import { formUrl } from "../job-key";
import type { Requirement } from "../match/score";

export type Ready = { job_id: string; title: string; employer: string; location: string | null; url: string | null; version: string; score: number; reqs: Requirement[] };

/** Jobs with a tailored resume waiting for the student's approval. Scores are worked out fresh from the current resume. */
export async function readyJobs(c: Candidate, company_id: string): Promise<Ready[]> {
  const rows = await q<{ job_id: string; version: string }>(
    `select m.job_id, m.resume_version_id version from matches m
     where m.candidate_id=$1 and not m.dismissed and m.resume_version_id is not null
       and not exists (select 1 from applications a where a.candidate_id=m.candidate_id and a.job_id=m.job_id)`, [c.id]);
  if (!rows.length) return [];
  const open = new Map((await jobs(company_id)).map((j) => [j.id, j]));
  return rows.flatMap((r) => {
    const job = open.get(r.job_id);
    if (!job) return [];
    const [m] = scored(c, [job]);
    return [{ job_id: job.id, title: job.title, employer: job.employer, location: job.location, url: job.apply_url ? formUrl(job.apply_url) : null, version: r.version, score: m!.score, reqs: m!.reqs }];
  }).sort((a, b) => b.score - a.score);
}
