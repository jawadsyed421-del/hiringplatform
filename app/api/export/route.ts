import { viewer } from "@/lib/auth";
import { applications, audit } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

// Quote every cell and defuse spreadsheet formulas.
const csv = (v: string | null) => `"${(v ?? "").replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;

/** Admin only. */
export async function GET() {
  const v = await viewer("admin");
  if (!v) return new Response("Admins only.", { status: 403 });
  const rows = await applications({ company_id: v.company_id });
  await audit(v, "export", "applications", v.company_id);
  const lines = [["Candidate", "Job", "Company", "Date", "Status"], ...rows.map((a) => [a.candidate, a.job, a.employer, a.applied_on, a.status])];
  return new Response(lines.map((l) => l.map(csv).join(",")).join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="applications.csv"' },
  });
}
