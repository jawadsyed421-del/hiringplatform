import Link from "next/link";
import { after } from "next/server";
import { FinderStatus } from "@/components/finder-status";
import { due, findJobs, lastRun } from "@/lib/auto/find";
import { readyJobs } from "@/lib/auto/ready";
import { MatchSpectrum } from "@/components/match-spectrum";
import { PageTitle } from "@/components/page-title";
import { ScoreRing } from "@/components/score-ring";
import { button, button2, panel } from "@/components/ui";
import { q } from "@/lib/db/local";
import { applications, jobs, scored } from "@/lib/db/queries";
import { myRecord } from "@/lib/me";
import { CompanyMessages, ReplyAlerts, keepRepliesFresh } from "@/components/replies";

/** The automatic job search keeps running after this page answers; online servers stop it after this many seconds. */
export const maxDuration = 300;

export default async function Home({ searchParams }: { searchParams: Promise<{ finished?: string }> }) {
  const { finished } = await searchParams;
  const sent = Number(finished);
  const { v, c } = await myRecord();
  const [list, apps, [prep]] = await Promise.all([
    jobs(v.company_id), applications({ company_id: v.company_id, candidate_id: c.id }),
    q<{ n: number; avg: number | null }>(
      `select count(*)::int n, round(avg((feedback->>'score')::numeric),1)::float avg from interview_answers where candidate_id=$1 and feedback is not null`, [c.id]),
  ]);
  // Keeps the search fresh: a new run starts in the background once a day.
  if (await due(c.id)) after(() => findJobs(v));
  await keepRepliesFresh(v.id);
  const [run, ready] = await Promise.all([lastRun(c.id), readyJobs(c, v.company_id)]);
  const matches = scored(c, list);
  const top = matches.slice(0, 4);
  const best = matches[0]?.score ?? 0;
  const interviews = apps.filter((a) => a.status === "interview" || a.status === "offer").length;
  const stats: [string, string | number][] = [
    ["Ready to approve", ready.length], ["Applications", apps.length], ["Interviews", interviews], ["Practice average", prep?.avg ? `${prep.avg} / 5` : "None yet"],
  ];
  return (
    <>
      <PageTitle title={`Hi, ${c.full_name.split(" ")[0]}`} intro="Your best matches, your applications and your interview practice, in one place.">
        <Link href="/jobs" className={button}>See all jobs</Link>
      </PageTitle>

      {sent > 0 && (
        <section role="status" className={`${panel} mb-8 border-l-8 border-l-signal p-6`}>
          <p className="text-section font-bold">Done. You sent {sent} application{sent === 1 ? "" : "s"} in a row.</p>
          <p className="mt-2 text-read text-slate">When a company replies in your Gmail, it shows up below. If one invites you to interview, your prep is ready.</p>
        </section>
      )}
      <ReplyAlerts apps={apps} />
      <FinderStatus run={run} ready={ready.length} />

      <div className="grid gap-5 lg:grid-cols-[1fr_2fr]">
        <section className={`${panel} flex flex-col items-center justify-center p-8 text-center`}>
          <ScoreRing score={best} size={150} label="Best match" />
          <h2 className="mt-4 text-section font-bold">Your best match today</h2>
          <p className="text-slate">{matches[0] ? `${matches[0].job.title} at ${matches[0].job.employer}` : "No open jobs yet."}</p>
        </section>
        <dl className="grid grid-cols-2 gap-5">
          {stats.map(([k, val]) => (
            <div key={k} className={`${panel} p-6`}>
              <dt className="text-slate">{k}</dt>
              <dd className="num mt-2 text-score font-extrabold">{val}</dd>
            </div>
          ))}
        </dl>
      </div>

      <CompanyMessages userId={v.id} candidateId={c.id} />

      <h2 className="mb-4 mt-12 text-section font-bold">Top matches for you</h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {top.map((m) => (
          <li key={m.job.id} className={`${panel} p-6`}>
            <div className="flex items-start gap-4">
              <ScoreRing score={m.score} size={56} />
              <div className="min-w-0">
                <p className="truncate text-read font-bold">{m.job.title}</p>
                <p className="text-slate">{m.job.employer}{m.job.location ? `, ${m.job.location}` : ""}</p>
              </div>
            </div>
            <div className="mt-5"><MatchSpectrum reqs={m.reqs} /></div>
            <div className="mt-5 flex gap-2">
              <Link href={`/jobs/${m.job.id}`} className={button}>Tailor resume</Link>
              <Link href={`/prep?job=${m.job.id}`} className={button2}>Practise interview</Link>
            </div>
          </li>
        ))}
      </ul>

      <h2 className="mb-4 mt-12 text-section font-bold">Recent applications</h2>
      {apps.length === 0 ? (
        <p className={`${panel} p-6`}>No applications yet. Tailor your resume for a job, then click Log as applied.</p>
      ) : (
        <ul className={`${panel} divide-y divide-rule`}>
          {apps.slice(0, 5).map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
              <span><span className="font-bold">{a.job}</span> <span className="text-slate">at {a.employer}</span></span>
              <span className="num text-slate">{a.applied_on}</span>
              <span className="rounded-full bg-mint px-3 py-1 font-semibold capitalize">{a.status}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
