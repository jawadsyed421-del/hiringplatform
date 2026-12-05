import Link from "next/link";
import { notFound } from "next/navigation";
import { CandidateDetails } from "@/components/candidate-details";
import { ScoreRing } from "@/components/score-ring";
import { panel } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { q } from "@/lib/db/local";
import { applications, audit, candidates, jobs, scored } from "@/lib/db/queries";

export default async function AdminCandidate({ params }: { params: Promise<{ id: string }> }) {
  const v = await requireViewer("admin");
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [c] = await candidates({ company_id: v.company_id, id });
  if (!c) notFound();
  await audit(v, "view", "candidates", c.id);
  const [apps, open, practice] = await Promise.all([
    applications({ company_id: v.company_id, candidate_id: c.id }), jobs(v.company_id),
    q<{ n: number; avg: number | null }>("select count(*)::int n, round(avg((feedback->>'score')::numeric),1)::float avg from interview_answers where candidate_id=$1", [c.id]),
  ]);
  const top = c.has_profile ? scored(c, open).slice(0, 3) : [];
  return (
    <>
      <Link href="/admin/candidates" className="font-semibold text-slate hover:text-ink">Back to candidates</Link>
      <h1 className="mb-6 mt-4 text-page font-extrabold">{c.full_name}</h1>
      <CandidateDetails c={c} />
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <section className={`${panel} p-6`}>
          <h2 className="text-section font-bold">Top matches</h2>
          {top.length === 0 && <p className="mt-2 text-slate">No resume uploaded yet.</p>}
          <ul className="mt-3 space-y-3">{top.map((m) => <li key={m.job.id} className="flex items-center gap-3"><ScoreRing score={m.score} size={44} /><span>{m.job.title} at {m.job.employer}</span></li>)}</ul>
        </section>
        <section className={`${panel} p-6 lg:col-span-2`}>
          <h2 className="text-section font-bold">Applications</h2>
          {apps.length === 0 && <p className="mt-2 text-slate">None yet.</p>}
          <ul className="mt-3 divide-y divide-rule">{apps.map((a) => (
            <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2"><span><b>{a.job}</b> at {a.employer}</span><span className="num text-slate">{a.applied_on}</span><span className="capitalize">{a.status}</span></li>
          ))}</ul>
          <p className="mt-4 text-slate">Practice answers: <span className="num font-semibold text-ink">{practice[0]?.n ?? 0}</span>{practice[0]?.avg ? `, average ${practice[0].avg} / 5` : ""}</p>
        </section>
      </div>
    </>
  );
}
