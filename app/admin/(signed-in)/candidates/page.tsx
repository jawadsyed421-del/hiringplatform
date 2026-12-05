import Link from "next/link";
import { cell } from "@/components/cell";
import { DataTable } from "@/components/data-table";
import { PageTitle } from "@/components/page-title";
import { requireViewer } from "@/lib/auth";
import { q } from "@/lib/db/local";
import { candidates, jobs, place, scored } from "@/lib/db/queries";

export default async function AdminCandidates() {
  const v = await requireViewer("admin");
  const [list, open, counts] = await Promise.all([
    candidates({ company_id: v.company_id }), jobs(v.company_id),
    q<{ candidate_id: string; n: number }>("select candidate_id, count(*)::int n from applications where company_id=$1 group by candidate_id", [v.company_id]),
  ]);
  const apps = new Map(counts.map((r) => [r.candidate_id, r.n]));
  return (
    <>
      <PageTitle title="Candidates" intro="Read only. Candidates manage their own profiles." />
      <DataTable empty="No candidates yet. They appear here when they sign up."
        columns={[{ label: "Name" }, { label: "Title" }, { label: "Email" }, { label: "Location" }, { label: "Resume" }, { label: "Best match", numeric: true }, { label: "Applications", numeric: true }, { label: "Joined" }]}
        rows={list.map((c) => {
          const best = c.has_profile ? (scored(c, open)[0]?.score ?? 0) : 0;
          return { key: c.id, cells: [
            cell(c.full_name, <Link className="font-semibold underline" href={`/admin/candidates/${c.id}`}>{c.full_name}</Link>), cell(c.title ?? ""), cell(c.email ?? ""),
            cell(place(c)), cell(c.has_profile ? "Uploaded" : "Not yet"), cell(best, c.has_profile ? best : "None"), cell(apps.get(c.id) ?? 0),
            cell(String(c.created_at).slice(0, 10)),
          ] };
        })} />
    </>
  );
}
