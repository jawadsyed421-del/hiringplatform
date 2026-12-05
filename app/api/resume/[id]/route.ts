import { anyViewer } from "@/lib/auth";
import { q } from "@/lib/db/local";
import { audit } from "@/lib/db/queries";
import { resumeDocx } from "@/lib/resume/docx";
import { resumePdf } from "@/lib/resume/pdf";
import type { Resume } from "@/lib/tailor";

/** A candidate downloads only their own resumes; an admin, any in their company; the super admin, any. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await anyViewer();
  if (!v) return new Response("Sign in first.", { status: 401 });
  const [r] = await q<{ content: Resume }>(
    `select r.content from resume_versions r join candidates c on c.id=r.candidate_id
     where r.id::text=$1 and ($2 = 'super_admin' or (r.company_id=$3 and ($2 = 'company_admin' or c.user_id=$4)))`,
    [id, v.role, v.company_id, v.id]);
  if (!r) return new Response("Resume not found.", { status: 404 });
  const docx = new URL(req.url).searchParams.get("format") === "docx";
  const body = docx ? await resumeDocx(r.content) : await resumePdf(r.content);
  await audit(v, "export", "resume_versions", id);
  const name = r.content.name.replace(/[^A-Za-z0-9]+/g, "-");
  return new Response(new Uint8Array(body), { headers: {
    "content-type": docx ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/pdf",
    "content-disposition": `attachment; filename="${name}-resume.${docx ? "docx" : "pdf"}"`,
  } });
}
