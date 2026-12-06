// Opens a company's application form for a job the student approves (clicking the link is the approval).
// /api/go/next takes the best match not applied to yet, so a student can go through their matches one after another.
import { redirect } from "next/navigation";
import { requireCandidate } from "@/lib/auth";
import { readyJobs } from "@/lib/auto/ready";
import { candidates, logApplication } from "@/lib/db/queries";
import { q } from "@/lib/db/local";

export async function GET(_: Request, { params }: { params: Promise<{ job: string }> }) {
  const v = await requireCandidate();
  const { job } = await params;
  const [c] = await candidates({ company_id: v.company_id, user_id: v.id });
  if (!c) redirect("/login");
  const ready = (await readyJobs(c, v.company_id)).filter((r) => r.url);
  const pick = job === "next" ? ready[0] : ready.find((r) => r.job_id === job);
  if (!pick) redirect(job === "next" ? "/applications?done=1" : `/jobs/${encodeURIComponent(job)}`);
  const [m] = await q<{ resume_version_id: string | null }>("select resume_version_id from matches where candidate_id=$1 and job_id=$2", [c.id, pick.job_id]);
  await logApplication(v, c.id, pick.job_id, m?.resume_version_id ?? null, pick.url);
  redirect(pick.url!);
}
