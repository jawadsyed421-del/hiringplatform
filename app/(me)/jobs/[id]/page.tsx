import Link from "next/link";
import { notFound } from "next/navigation";
import { GapList } from "@/components/gap-list";
import { MatchSpectrum } from "@/components/match-spectrum";
import { ScoreRing } from "@/components/score-ring";
import { Tailor } from "@/components/tailor";
import { button2, panel } from "@/components/ui";
import { q } from "@/lib/db/local";
import { jobs, scored } from "@/lib/db/queries";
import { myRecord } from "@/lib/me";
import type { Resume } from "@/lib/tailor";

export const maxDuration = 300;

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { v, c } = await myRecord();
  const [job] = await jobs(v.company_id, (await params).id);
  if (!job) notFound();
  const { reqs, score } = scored(c, [job])[0]!;
  const [version] = await q<{ id: string; content: Resume }>(
    "select id, content from resume_versions where candidate_id=$1 and job_id=$2 order by created_at desc limit 1", [c.id, job.id]);
  const originals = Object.fromEntries([["summary", c.profile.summary], ...c.profile.experience.flatMap((e) => e.bullets.map((b) => [b.id, b.text]))]);
  const gaps = reqs.filter((r) => r.status !== "proven").map((r) => ({ label: r.label, must: r.must }));
  return (
    <>
      <Link href="/jobs" className="font-semibold text-slate hover:text-ink">Back to jobs</Link>
      <div className={`${panel} mt-4 flex flex-wrap items-center gap-6 p-6`}>
        <ScoreRing score={score} size={88} />
        <div className="min-w-0 flex-1">
          <h1 className="text-page font-extrabold">{job.title}</h1>
          <p className="text-read text-slate">{[job.employer, job.location, job.work_mode, job.pay].filter(Boolean).join(", ")}</p>
          <div className="mt-4"><MatchSpectrum reqs={reqs} size="full" /></div>
        </div>
        <div className="flex flex-col gap-2">
          {job.apply_url && <a href={job.apply_url} target="_blank" rel="noreferrer" className={button2}>Open application page</a>}
          <Link href={`/prep?job=${job.id}`} className={button2}>Practise interview</Link>
        </div>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[340px_1fr]">
        <div className="space-y-5 self-start">
          <section className={`${panel} p-6`}>
            <h2 className="text-section font-bold">What the job asks for</h2>
            <ul className="mt-3 space-y-2">{reqs.map((r) => (
              <li key={r.label}><span className="font-semibold">{r.label}</span>{r.must ? " (must have)" : ""}<br /><span className="text-slate">{r.evidence ?? "Not shown in your resume"}</span></li>
            ))}</ul>
          </section>
          <GapList jobId={job.id} gaps={gaps} />
          {job.description && <details className={`${panel} p-6`}><summary className="cursor-pointer font-bold">Full job description</summary><p className="mt-3 whitespace-pre-wrap">{job.description}</p></details>}
        </div>
        <Tailor jobId={job.id} versionId={version?.id ?? null} resume={version?.content ?? null} originals={originals} />
      </div>
    </>
  );
}
