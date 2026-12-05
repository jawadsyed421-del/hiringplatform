import type { CandidateViewer } from "../auth";
import { generateJSON } from "../ai";
import { tailorPrompt } from "../ai/prompts/tailor.v1";
import { q } from "../db/local";
import { audit, candidates, jobs, logUsage } from "../db/queries";
import { buildResume, TailorOutput } from "./index";

/** Tailors the signed-in candidate's own resume for one job. */
export async function createTailoredVersion(v: CandidateViewer, jobId: string) {
  const [c] = await candidates({ company_id: v.company_id, user_id: v.id });
  const [job] = await jobs(v.company_id, jobId);
  if (!c || !job) throw new Error("That job is no longer open.");
  if (!c.has_profile) throw new Error("Upload your resume first.");
  const needs = job.needs.map((n) => n[0]);
  const description = job.description || `${job.title} at ${job.employer}. Asks for: ${needs.join(", ")}`;
  const ai = await generateJSON("tailored resume", TailorOutput, tailorPrompt(c.profile, description, needs), (u) => logUsage(v, "tailor", u));
  const resume = buildResume(
    { name: c.full_name, email: c.email ?? "", phone: c.phone ?? "", location: [c.city, c.region].filter(Boolean).join(", ") },
    c.profile, needs, ai);
  const map = Object.fromEntries(resume.experience.flatMap((e) => e.bullets.map((b, i) => [`${e.id}:${i}`, b.source_ids])));
  const [row] = await q<{ id: string }>(
    "insert into resume_versions (company_id,candidate_id,job_id,content,source_map) values ($1,$2,$3,$4,$5) returning id",
    [v.company_id, c.id, jobId, JSON.stringify(resume), JSON.stringify(map)]);
  await audit(v, "create", "resume_versions", row!.id);
  return row!.id;
}
