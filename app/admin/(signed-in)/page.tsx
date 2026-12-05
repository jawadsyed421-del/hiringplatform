import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { panel } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { q } from "@/lib/db/local";

export default async function AdminHome() {
  const v = await requireViewer("admin");
  const [t] = await q<Record<string, number>>(
    `select (select count(*)::int from candidates where company_id=$1) candidates,
      (select count(*)::int from candidates c where company_id=$1 and user_id is not null) registered,
      (select count(*)::int from candidates c where company_id=$1 and exists (select 1 from candidate_profiles p where p.candidate_id=c.id)) profiles,
      (select count(*)::int from jobs where company_id=$1 and status='open') jobs,
      (select count(*)::int from applications where company_id=$1) applications,
      (select count(*)::int from applications where company_id=$1 and applied_on > current_date-7) week,
      (select count(*)::int from applications where company_id=$1 and status in ('interview','offer')) interviews,
      (select count(*)::int from interview_sessions where company_id=$1) practice`, [v.company_id]);
  const stats: [string, number, string][] = [
    ["Candidates", t!.candidates!, "/admin/candidates"], ["Signed up themselves", t!.registered!, "/admin/candidates"], ["With a resume", t!.profiles!, "/admin/candidates"],
    ["Open jobs", t!.jobs!, "/admin/jobs"], ["Applications", t!.applications!, "/admin/applications"], ["Applications this week", t!.week!, "/admin/applications"],
    ["Interviews and offers", t!.interviews!, "/admin/applications"], ["Practice interviews", t!.practice!, "/admin/candidates"],
  ];
  return (
    <>
      <PageTitle title="Overview" intro="Everything happening on the job portal." />
      <ul className="grid grid-cols-2 gap-5 md:grid-cols-4">
        {stats.map(([k, n, href]) => (
          <li key={k}><Link href={href} className={`${panel} block p-6 hover:border-ink`}>
            <span className="text-slate">{k}</span><span className="num mt-2 block text-score font-extrabold">{n}</span>
          </Link></li>
        ))}
      </ul>
    </>
  );
}
