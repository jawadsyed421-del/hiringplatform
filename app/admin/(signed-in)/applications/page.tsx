import { cell } from "@/components/cell";
import { DataTable } from "@/components/data-table";
import { PageTitle } from "@/components/page-title";
import { button2 } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { applications } from "@/lib/db/queries";

export default async function AdminApplications() {
  const v = await requireViewer("admin");
  const rows = await applications({ company_id: v.company_id });
  return (
    <>
      <PageTitle title="Applications" intro="Every application logged by every candidate.">
        <a href="/api/export" className={button2}>Download CSV</a>
      </PageTitle>
      <DataTable empty="No applications yet."
        columns={[{ label: "Candidate" }, { label: "Job" }, { label: "Company" }, { label: "Applied" }, { label: "Status" }]}
        rows={rows.map((a) => ({ key: a.id, cells: [cell(a.candidate), cell(a.job), cell(a.employer), cell(a.applied_on), cell(a.status, <span className="capitalize">{a.status}</span>)] }))} />
    </>
  );
}
