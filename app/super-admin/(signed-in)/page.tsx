import { cell } from "@/components/cell";
import { DataTable } from "@/components/data-table";
import { PageTitle } from "@/components/page-title";
import { requireViewer } from "@/lib/auth";
import { q } from "@/lib/db/local";

export default async function SuperHome() {
  await requireViewer("super");
  const [companies, users, usage] = await Promise.all([
    q<{ id: string; name: string; status: string; candidates: number; jobs: number; applications: number; staff: number }>(
      `select c.id, c.name, c.status,
        (select count(*)::int from candidates x where x.company_id=c.id) candidates,
        (select count(*)::int from jobs x where x.company_id=c.id) jobs,
        (select count(*)::int from applications x where x.company_id=c.id) applications,
        (select count(*)::int from users x where x.company_id=c.id and x.role <> 'candidate') staff
       from companies c order by c.created_at`),
    q<{ role: string; n: number }>("select role::text, count(*)::int n from users group by role order by role"),
    q<{ company: string; task: string; calls: number; input: number; output: number }>(
      `select c.name company, u.task, count(*)::int calls, sum(u.input_tokens)::int input, sum(u.output_tokens)::int output
       from ai_usage u join companies c on c.id=u.company_id group by c.name, u.task order by c.name, u.task`),
  ]);
  const roleName: Record<string, string> = { super_admin: "Super admins", company_admin: "Admins", recruiter: "Recruiters", candidate: "Candidates" };
  return (
    <>
      <PageTitle title="Platform overview" intro="All companies, accounts and AI use. Only names and counts are shown here." />
      <dl className="mb-10 grid grid-cols-2 gap-5 md:grid-cols-4">
        {users.map((u) => <div key={u.role} className="rounded-panel border border-rule bg-surface p-6 shadow-card"><dt className="text-slate">{roleName[u.role] ?? u.role}</dt><dd className="num mt-2 text-score font-extrabold">{u.n}</dd></div>)}
      </dl>
      <h2 className="mb-3 text-section font-bold">Companies</h2>
      <DataTable empty="No companies."
        columns={[{ label: "Company" }, { label: "Status" }, { label: "Staff", numeric: true }, { label: "Candidates", numeric: true }, { label: "Jobs", numeric: true }, { label: "Applications", numeric: true }]}
        rows={companies.map((c) => ({ key: c.id, cells: [cell(c.name), cell(c.status), cell(c.staff), cell(c.candidates), cell(c.jobs), cell(c.applications)] }))} />
      <h2 className="mb-3 mt-10 text-section font-bold">AI use</h2>
      <p className="mb-3 text-slate">Token counts per company and task. Multiply by your provider&apos;s price per million tokens for the cost.</p>
      <DataTable empty="No AI calls yet."
        columns={[{ label: "Company" }, { label: "Task" }, { label: "Calls", numeric: true }, { label: "Input tokens", numeric: true }, { label: "Output tokens", numeric: true }]}
        rows={usage.map((u) => ({ key: u.company + u.task, cells: [cell(u.company), cell(u.task), cell(u.calls), cell(u.input, u.input.toLocaleString("en-US")), cell(u.output, u.output.toLocaleString("en-US"))] }))} />
    </>
  );
}
