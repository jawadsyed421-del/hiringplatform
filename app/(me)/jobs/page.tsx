import Link from "next/link";
import { MatchSpectrum } from "@/components/match-spectrum";
import { PageTitle } from "@/components/page-title";
import { ScoreRing } from "@/components/score-ring";
import { panel } from "@/components/ui";
import { jobs, scored } from "@/lib/db/queries";
import { myRecord } from "@/lib/me";
import { readyJobs } from "@/lib/auto/ready";

const modes = ["All", "Remote", "Hybrid", "Onsite"];

/** Jobs from the live feeds link to the company's real application page; sample jobs do not. */
const REAL = /^https:\/\/(boards\.greenhouse\.io|job-boards\.greenhouse\.io|jobs\.lever\.co|jobs\.ashbyhq\.com|www\.adzuna\.)/;

export default async function Jobs({ searchParams }: { searchParams: Promise<{ mode?: string; fresh?: string }> }) {
  const { v, c } = await myRecord();
  const { mode, fresh } = await searchParams;
  const waiting = (await readyJobs(c, v.company_id)).filter((r) => r.url);
  const list = scored(c, await jobs(v.company_id)).filter((m) => !mode || mode === "All" || m.job.work_mode === mode);
  return (
    <>
      <PageTitle title="Jobs" intro="Found for you automatically and sorted by how well your resume matches. Hover the bar to see what each job asks for and where your resume shows it." />
      {waiting.length > 0 && (
        <section className={`${panel} ${fresh ? "rise border-l-8 border-l-brand" : ""} mb-6 flex flex-wrap items-center justify-between gap-4 p-6`}>
          <div>
            <p className="text-read font-bold">{fresh ? "Your search is done. " : ""}{waiting.length} of your best matches have a resume tailored and are ready to apply.</p>
            <p className="text-slate">We open each company's form, the Chrome helper fills it, you check it and press Submit, then we open the next one.</p>
          </div>
          <a href="/api/go/next?run=1" className="rounded-full bg-ink px-6 py-3 font-semibold text-white hover:bg-black">Start applying</a>
        </section>
      )}
      <nav aria-label="Work mode" className="mb-6 flex flex-wrap gap-2">
        {modes.map((m) => {
          const on = (mode ?? "All") === m;
          return <Link key={m} href={m === "All" ? "/jobs" : `/jobs?mode=${m}`} aria-current={on ? "true" : undefined}
            className={`rounded-full border px-4 py-2 font-semibold ${on ? "border-ink bg-ink text-white" : "border-rule bg-surface hover:border-ink"}`}>{m}</Link>;
        })}
      </nav>
      {list.length === 0 && <p className={`${panel} p-6`}>No jobs for this filter. Choose All.</p>}
      <ul className="space-y-3">
        {list.map(({ job, reqs, score }) => (
          <li key={job.id} className={`${panel} grid items-center gap-5 p-5 md:grid-cols-[auto_1.2fr_1fr_auto]`}>
            <ScoreRing score={score} size={56} />
            <div className="min-w-0">
              <Link href={`/jobs/${job.id}`} className="text-read font-bold hover:underline">{job.title}</Link>
              <p className="text-slate">{[job.employer, job.location, job.work_mode, job.pay].filter(Boolean).join(", ")}</p>
            </div>
            <MatchSpectrum reqs={reqs} />
            <Link href={`/jobs/${job.id}`} className="rounded-full bg-ink px-4 py-2 text-center font-semibold text-white hover:bg-black">Open</Link>
          </li>
        ))}
      </ul>
      {list.some((m) => REAL.test(m.job.apply_url ?? "")) && (
        <p className="mt-8 text-slate">Real jobs from companies&apos; own career pages{list.some((m) => m.job.source === "Adzuna") && <>, and from <a href="https://www.adzuna.com" target="_blank" rel="noreferrer" className="font-semibold underline">Adzuna</a></>}. You always apply on the company&apos;s own site.</p>
      )}
    </>
  );
}
