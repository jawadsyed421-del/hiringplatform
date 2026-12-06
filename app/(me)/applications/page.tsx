import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { ReadyList } from "@/components/ready-list";
import { readyJobs } from "@/lib/auto/ready";
import { StatusSelect } from "@/components/status-select";
import { panel } from "@/components/ui";
import { applications } from "@/lib/db/queries";
import { myRecord } from "@/lib/me";
import { AppliedNote, EmailPanel, ReplyAlerts, keepRepliesFresh } from "@/components/replies";

export const maxDuration = 60; // reading new replies runs after the page has answered

export default async function Applications({ searchParams }: { searchParams: Promise<{ email?: string; applied?: string; next?: string; done?: string }> }) {
  const { v, c } = await myRecord();
  await keepRepliesFresh(v.id);
  const [apps, ready] = await Promise.all([applications({ company_id: v.company_id, candidate_id: c.id }), readyJobs(c, v.company_id)]);
  const { email, applied, next, done } = await searchParams;
  const waiting = ready.filter((r) => r.url);
  const upNext = next && waiting[0] ? { title: waiting[0].title, employer: waiting[0].employer, left: waiting.length } : undefined;
  return (
    <>
      <PageTitle title="Applications" intro="We find jobs and tailor your resume for each. You approve, the company form opens already filled, and you press Submit. Replies from companies show up here by themselves." />
      <AppliedNote userId={v.id} app={apps.find((a) => a.id === applied)} next={upNext} />
      {done && <p role="status" className={`${panel} mb-8 p-6 text-read font-bold`}>You have gone through all your matches. New ones appear here after the next search.</p>}
      <ReplyAlerts apps={apps} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-section font-bold">Ready to approve</h2>
        {waiting.length > 0 && <a href="/api/go/next?run=1" className="rounded-full bg-ink px-5 py-2.5 font-semibold text-white hover:bg-black">Apply to all {waiting.length}, one by one</a>}
      </div>
      {ready.length === 0
        ? <p className={`${panel} mb-10 p-6 text-slate`}>Nothing waiting. New matches appear here after each automatic search.</p>
        : <div className="mb-10"><ReadyList items={ready} /></div>}
      <h2 className="mb-4 text-section font-bold">Applied</h2>
      {apps.length === 0 ? (
        <div className={`${panel} p-8`}>
          <p className="text-read">No applications yet.</p>
          <p className="text-slate">Approve a job above, or open any job, tailor your resume and click Log as applied.</p>
          <Link href="/jobs" className="mt-4 inline-block font-semibold underline">Find a job</Link>
        </div>
      ) : (
        <div className={`${panel} overflow-x-auto`}>
          <table>
            <thead><tr><th>Job</th><th>Company</th><th>Applied</th><th>Resume</th><th>Status</th><th>Latest from the company</th></tr></thead>
            <tbody>
              {apps.map((a) => (
                <tr key={a.id}>
                  <td><Link href={`/jobs/${a.job_id}`} className="font-semibold hover:underline">{a.job}</Link></td>
                  <td>{a.employer}</td>
                  <td className="num">{a.applied_on}</td>
                  <td>{a.resume ? <a className="font-semibold text-signal underline" href={`/api/resume/${a.resume}?format=pdf`}>PDF</a> : <span className="text-slate">Master resume</span>}</td>
                  <td><StatusSelect id={a.id} value={a.status} /></td>
                  <td className="max-w-xs text-slate">{a.news ? <><span className="num">{a.news_on}</span> {a.news}</> : "No reply yet"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-10 max-w-3xl"><EmailPanel userId={v.id} next="/applications" result={email} /></div>
    </>
  );
}
