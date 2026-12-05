import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { StartPrep } from "@/components/start-prep";
import { readyJobs } from "@/lib/auto/ready";
import { panel } from "@/components/ui";
import { q } from "@/lib/db/local";
import { jobs, scored } from "@/lib/db/queries";
import { myRecord } from "@/lib/me";
import type { Report } from "@/lib/prep";

export default async function Prep({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const { v, c } = await myRecord();
  const list = scored(c, await jobs(v.company_id)).map((m) => ({ id: m.job.id, name: `${m.job.title} at ${m.job.employer} (match ${m.score})` }));
  const ready = await readyJobs(c, v.company_id);
  const chosen = (await searchParams).job;
  const past = await q<{ id: string; job: string | null; report: Report | null; answered: number; created: string }>(
    `select s.id, j.title || ' at ' || j.employer job, s.report, to_char(s.created_at,'YYYY-MM-DD') created,
       (select count(*)::int from interview_answers a where a.session_id=s.id) answered
     from interview_sessions s left join jobs j on j.id=s.job_id where s.candidate_id=$1 order by s.created_at desc`, [c.id]);
  return (
    <>
      <PageTitle title="Interview prep" intro="For each job you get tips on how to approach that company, then 8 practice questions. Each answer gets a score, what worked, what was missing and a stronger version." />
      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-5">
          {ready.length > 0 && (
            <section className={`${panel} p-6`}>
              <h2 className="text-section font-bold">Your jobs waiting for approval</h2>
              <p className="mt-1 text-slate">Pick one to get questions and tips for that company.</p>
              <ul className="mt-3 flex flex-wrap gap-2">{ready.map((r) => (
                <li key={r.job_id}><Link href={`/prep?job=${r.job_id}`} aria-current={chosen === r.job_id ? "true" : undefined}
                  className={`block rounded-full border px-4 py-2 font-semibold ${chosen === r.job_id ? "border-ink bg-ink text-white" : "border-rule hover:border-ink"}`}>{r.title}, {r.employer}</Link></li>
              ))}</ul>
            </section>
          )}
          <StartPrep key={chosen ?? "none"} jobs={list} selected={chosen} />
        </div>
        <section className={`${panel} p-6`}>
          <h2 className="text-section font-bold">Past practice</h2>
          {past.length === 0 && <p className="mt-2 text-slate">Nothing yet. Your sessions will show here.</p>}
          <ul className="mt-3 divide-y divide-rule">
            {past.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                <Link href={`/prep/${s.id}`} className="min-w-0">
                  <span className="block truncate font-semibold hover:underline">{s.job ?? "General interview"}</span>
                  <span className="num text-slate">{s.created}, {s.answered} answered</span>
                </Link>
                <span className="num shrink-0 rounded-full bg-mint px-3 py-1 font-bold">{s.report ? `${s.report.average} / 5` : "In progress"}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
