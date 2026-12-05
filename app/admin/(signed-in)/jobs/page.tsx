import Link from "next/link";
import { cell } from "@/components/cell";
import { DataTable } from "@/components/data-table";
import { PageTitle } from "@/components/page-title";
import { button } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { jobs } from "@/lib/db/queries";

export default async function AdminJobs() {
  const v = await requireViewer("admin");
  const list = await jobs(v.company_id);
  return (
    <>
      <PageTitle title="Jobs" intro="Open jobs candidates can match against."><Link href="/admin/jobs/new" className={button}>Add a job</Link></PageTitle>
      <DataTable empty="No open jobs. Add one."
        columns={[{ label: "Job" }, { label: "Company" }, { label: "Location" }, { label: "Mode" }, { label: "Asks for", numeric: true }, { label: "Posted" }, { label: "Source" }]}
        rows={list.map((j) => ({ key: j.id, cells: [cell(j.title), cell(j.employer), cell(j.location ?? ""), cell(j.work_mode ?? ""), cell(j.needs.length), cell(j.posted_on ?? ""), cell(j.source)] }))} />
    </>
  );
}
