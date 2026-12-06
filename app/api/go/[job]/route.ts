// Opens a company's application form for a job the student approves (clicking the link is the approval).
// /api/go/next takes the best match not applied to yet.
// /api/go/next?run=1 starts "apply to all": after each form is sent, the helper calls /api/go/after,
// which opens the next company's form straight away, and Home once none are left.
// /api/go/after without a run (a single job) shows the "you applied" page instead.
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { requireCandidate } from "@/lib/auth";
import { readyJobs } from "@/lib/auto/ready";
import { candidates, logApplication } from "@/lib/db/queries";
import { q } from "@/lib/db/local";

const RUN = "bb-run";

export async function GET(req: Request, { params }: { params: Promise<{ job: string }> }) {
  const v = await requireCandidate();
  const { job } = await params;
  const url = new URL(req.url);
  const to = (path: string) => NextResponse.redirect(new URL(path, url));
  const sent = Number(req.headers.get("cookie")?.match(/(?:^|;\s*)bb-run=(\d+)/)?.[1] ?? NaN);

  let run: number | null = null; // how many forms this run has sent so far
  if (job === "after") {
    const id = url.searchParams.get("id") ?? "";
    if (Number.isNaN(sent)) return to(`/applications?applied=${encodeURIComponent(id)}`);
    run = sent + 1;
  } else if (job === "next" && url.searchParams.get("run") === "1") run = 0;

  const [c] = await candidates({ company_id: v.company_id, user_id: v.id });
  if (!c) redirect("/login");
  const ready = (await readyJobs(c, v.company_id)).filter((r) => r.url);
  const pick = job === "next" || job === "after" ? ready[0] : ready.find((r) => r.job_id === job);

  if (!pick) {
    const res = run !== null ? to(`/home?finished=${run}`) : to(job === "next" ? "/applications?done=1" : `/jobs/${encodeURIComponent(job)}`);
    res.cookies.delete(RUN);
    return res;
  }
  const [m] = await q<{ resume_version_id: string | null }>("select resume_version_id from matches where candidate_id=$1 and job_id=$2", [c.id, pick.job_id]);
  await logApplication(v, c.id, pick.job_id, m?.resume_version_id ?? null, pick.url);
  const res = to(pick.url!);
  if (run !== null) res.cookies.set(RUN, String(run), { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 3 });
  else res.cookies.delete(RUN); // a single job ends any run that was going
  return res;
}
