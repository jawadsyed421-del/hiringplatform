// Used by the Chrome extension. Every call needs the short-lived code from Settings. No CORS headers: web pages cannot read it.
import { createHash } from "node:crypto";
import { z } from "zod";
import { q } from "@/lib/db/local";
import type { Viewer } from "@/lib/auth";
import { audit, candidates, jobs, logApplication, saveJob, scored } from "@/lib/db/queries";
import { jobKey } from "@/lib/job-key";
import { readNeeds } from "@/lib/jobs-needs";
import { resumePdf } from "@/lib/resume/pdf";
import { buildResume, type Resume } from "@/lib/tailor";

const Body = z.object({
  candidateId: z.string(), url: z.string().url().max(2000),
  title: z.string().max(300).default(""), employer: z.string().max(200).default(""), description: z.string().max(20000).default(""),
});
const fail = (error: string, status: number) => Response.json({ error }, { status });

/** The code belongs to one account. A candidate's code only ever reaches that candidate's own record. */
async function allowed(req: Request): Promise<Viewer | null> {
  const code = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const [u] = await q<Omit<Viewer, "area">>(
    `select u.id, u.company_id, u.role::text role, u.full_name, u.email from extension_tokens t join users u on u.id=t.user_id
     where t.token_hash=$1 and t.expires_at > now()`, [createHash("sha256").update(code).digest("hex")]);
  return u ? { ...u, area: u.role === "candidate" ? "candidate" : "admin" } : null;
}
const visible = (v: Viewer, id?: string) => candidates({ company_id: v.company_id, id, user_id: v.role === "candidate" ? v.id : undefined });

export async function GET(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const v = await allowed(req);
  if (!v) return fail("The code is wrong or expired. Create a new one in Settings.", 401);
  if ((await params).action !== "candidates") return fail("Unknown request.", 404);
  return Response.json({ candidates: (await visible(v)).filter((c) => c.has_profile).map((c) => ({ id: c.id, name: c.full_name })) });
}

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const v = await allowed(req);
  if (!v) return fail("The code is wrong or expired. Create a new one in Settings.", 401);
  const raw = await req.json().catch(() => null);
  const { action } = await params;
  if (action === "pending") return pending(v, raw);
  const body = Body.safeParse(raw);
  if (!body.success) return fail("Open a job page and choose a candidate first.", 400);
  const { candidateId, url, title, employer, description } = body.data;
  const [c] = /^[0-9a-f-]{36}$/i.test(candidateId) ? await visible(v, candidateId) : [];
  if (!c) return fail("Candidate not found.", 404);
  const key = jobKey(url);
  const job = (await jobs(v.company_id)).find((j) => j.apply_url && jobKey(j.apply_url) === key);
  const [version] = job
    ? await q<{ id: string; content: Resume }>("select id, content from resume_versions where candidate_id=$1 and job_id=$2 order by created_at desc limit 1", [c.id, job.id])
    : [];

  if (action === "fill") {
    await audit(v, "export", "candidates", c.id);
    return Response.json(await fillFor(c, version?.content ?? null));
  }

  if (action === "save") {
    if (description.length < 40) return fail("Highlight the full job description, then save again.", 400);
    try {
      const needs = await readNeeds(v, description);
      const id = await saveJob(v, { title: title || "Untitled job", employer: employer || new URL(url).hostname, location: "", description, url, source: "Saved from the extension", needs });
      return Response.json({ score: scored(c, await jobs(v.company_id, id))[0]!.score });
    } catch (e) {
      return fail((e as Error).message, 502);
    }
  }

  if (action === "apply") {
    // A job we found ourselves keeps its name. Any other page: its title, and the company from the web address.
    const site = new URL(url).hostname.replace(/^(www|jobs|careers|boards|job-boards|apply)\./, "").split(".")[0] ?? "";
    const company = employer || job?.employer || site.charAt(0).toUpperCase() + site.slice(1);
    const jobId = job?.id ?? await saveJob(v, { title: title.slice(0, 300) || "Untitled job", employer: company, location: "", description, url, source: "Saved from the extension", needs: [] });
    const id = await logApplication(v, c.id, jobId, version?.id ?? null, url);
    return Response.json({ ok: true, id });
  }
  return fail("Unknown request.", 404);
}

type Candidate = Awaited<ReturnType<typeof visible>>[number];

/** What the helper types into the form, and the resume it attaches (the tailored one when there is one). */
async function fillFor(c: Candidate, tailored: Resume | null) {
  const resume = tailored ?? buildResume(
    { name: c.full_name, email: c.email ?? "", phone: c.phone ?? "", location: [c.city, c.region].filter(Boolean).join(", ") }, c.profile, [], null);
  return {
    data: {
      fullName: c.full_name, email: c.email ?? "", phone: c.phone ?? "", linkedin: c.linkedin_url ?? "", city: c.city ?? "", region: c.region ?? "",
      visa: c.visa_status ?? "", relocate: c.willing_to_relocate, rateAmount: c.rate_amount ? Number(c.rate_amount) : null, ratePeriod: c.rate_period,
      notice: c.notice_period ?? "", skills: c.profile.skills, employer: c.profile.experience[0]?.employer ?? "", jobTitle: c.profile.experience[0]?.title ?? "",
    },
    resume: { name: `${c.full_name.replace(/[^A-Za-z0-9]+/g, "-")}-resume.pdf`, base64: Buffer.from(await resumePdf(resume)).toString("base64") },
    warning: tailored ? null : "Form filled with the master resume. No tailored resume exists for this job. Review it, then click Submit yourself.",
  };
}

/**
 * The helper asks this on every Greenhouse, Lever or Ashby page. It only gets an answer for a job the student
 * approved in the app in the last 3 days. Otherwise it does nothing on that page.
 */
async function pending(v: Viewer, raw: unknown) {
  const url = z.object({ url: z.string().url().max(2000) }).safeParse(raw);
  if (!url.success || v.role !== "candidate") return Response.json({ fill: false });
  const [c] = await visible(v);
  if (!c) return Response.json({ fill: false });
  const key = jobKey(url.data.url);
  const apps = await q<{ id: string; job_id: string; apply_url: string | null; title: string; employer: string; version: string | null }>(
    `select a.id, a.job_id, j.apply_url, j.title, j.employer, a.resume_version_id version from applications a join jobs j on j.id=a.job_id
     where a.candidate_id=$1 and a.applied_on >= current_date - 3
       and (a.helper_filled_at is null or a.helper_filled_at > now() - interval '30 minutes')`, [c.id]);
  const app = apps.find((a) => a.apply_url && jobKey(a.apply_url) === key);
  if (!app) return Response.json({ fill: false });
  const [version] = app.version ? await q<{ content: Resume }>("select content from resume_versions where id=$1 and candidate_id=$2", [app.version, c.id]) : [];
  await q("update applications set helper_filled_at = coalesce(helper_filled_at, now()) where id=$1", [app.id]);
  await audit(v, "export", "candidates", c.id);
  return Response.json({ fill: true, job: `${app.title} at ${app.employer}`, ...(await fillFor(c, version?.content ?? null)) });
}
