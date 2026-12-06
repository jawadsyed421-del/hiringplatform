"use server";
// Candidate actions. Every one reads the signed-in candidate from the cookie and touches only their own rows.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { gmailReady, revoke, unseal } from "@/lib/email/gmail";
import { after } from "next/server";
import { generateJSON } from "@/lib/ai";
import { parsePrompt } from "@/lib/ai/prompts/parse.v1";
import { requireCandidate, requireViewer } from "@/lib/auth";
import { onSupabase, q } from "@/lib/db/local";
import { audit, logApplication, logUsage, saveJob } from "@/lib/db/queries";
import { readNeeds } from "@/lib/jobs-needs";
import { doubtfulFields, ParsedResume, Profile, toProfile } from "@/lib/profile/schema";
import { readResume } from "@/lib/resume/read";
import { statuses } from "@/lib/statuses";
import { createTailoredVersion } from "@/lib/tailor/run";
import { findJobs } from "@/lib/auto/find";
import type { Resume } from "@/lib/tailor";

const message = (e: unknown) => {
  const cause = (e as { cause?: { code?: string; message?: string; cause?: { code?: string } } }).cause;
  if (cause) console.error("request failed:", cause.code ?? cause.cause?.code ?? "", cause.message ?? "");
  return e instanceof Error ? e.message : "Something failed. Try again.";
};

/** Online the disk is read-only apart from the temp folder, so the original file is only kept for a short while there. */
const UPLOADS = onSupabase() ? join(tmpdir(), "uploads") : ".data/uploads";

export type Parsed =
  | { error: string }
  | { text: string; file: string; flags: string[]; fields: Record<"name" | "title" | "email" | "phone" | "location" | "linkedin", string>; profile: Profile };

export async function parseResume(_: Parsed | null, form: FormData): Promise<Parsed> {
  const v = await requireCandidate();
  try {
    const file = form.get("resume");
    if (!(file instanceof File) || file.size === 0) throw new Error("Choose a PDF or DOCX resume first.");
    if (file.size > 5_000_000) throw new Error("The file is over 5 MB. Upload a smaller one.");
    if (!/\.(pdf|docx)$/i.test(file.name)) throw new Error("Upload a PDF or DOCX file.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const stored = `${randomUUID()}.${file.name.toLowerCase().endsWith(".pdf") ? "pdf" : "docx"}`;
    mkdirSync(UPLOADS, { recursive: true });
    writeFileSync(join(UPLOADS, stored), bytes);
    const text = await readResume(file.name, bytes);
    const p = await generateJSON("resume", ParsedResume, parsePrompt(text), (u) => logUsage(v, "parse", u));
    return {
      text, file: stored, flags: doubtfulFields(p, text), profile: toProfile(p),
      fields: { name: p.name, title: p.title, email: p.email, phone: p.phone, location: p.location, linkedin: p.linkedin },
    };
  } catch (e) {
    return { error: message(e) };
  }
}

/** Saves the reviewed profile onto the candidate's own record, as a new version. */
export async function saveProfile(form: FormData) {
  const v = await requireCandidate();
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const profile = Profile.parse(JSON.parse(get("profile")));
  const [city, region] = get("location").split(",").map((s) => s.trim());
  const rate = Number(get("rate"));
  await q(
    `update candidates set full_name=$2, title=$3, phone=$4, linkedin_url=$5, visa_status=$6, city=$7, region=$8,
       willing_to_relocate=$9, remote_preference=$10, rate_amount=$11, rate_period=$12, rate_currency=$13, notice_period=$14
     where id=$1 and user_id=$15`,
    [v.candidateId, get("name") || v.full_name, get("title"), get("phone"), get("linkedin"), get("visa"), city || null, region || null,
     get("relocate") === "yes", get("remote") || null, rate > 0 ? rate : null, get("rate_period") || null, get("rate_currency") || null, get("notice"), v.id]);
  if (get("name")) await q("update users set full_name=$1 where id=$2", [get("name").slice(0, 120), v.id]);
  await q(
    `insert into candidate_profiles (company_id,candidate_id,version,data)
     values ($1,$2,(select coalesce(max(version),0)+1 from candidate_profiles where candidate_id=$2),$3)`,
    [v.company_id, v.candidateId, JSON.stringify(profile)]);
  const file = get("file").replace(/[^a-z0-9.-]/gi, "");
  if (file) await q("insert into resume_files (company_id,candidate_id,storage_path) values ($1,$2,$3)", [v.company_id, v.candidateId, join(UPLOADS, file)]);
  await audit(v, "update", "candidates", v.candidateId);
  // A new resume means new matches: search, score and tailor again in the background.
  after(() => findJobs(v, true));
  // New students are asked once to connect their email, so replies from companies are tracked for them.
  const [linked] = await q("select 1 from email_links where user_id=$1", [v.id]);
  const since = Date.now();
  redirect(gmailReady() && !linked ? `/connect-email?since=${since}` : `/searching?since=${since}`);
}

export async function tailorResume(jobId: string): Promise<{ error?: string }> {
  const v = await requireCandidate();
  try {
    await createTailoredVersion(v, jobId);
    revalidatePath(`/jobs/${jobId}`);
    return {};
  } catch (e) {
    return { error: message(e) };
  }
}

export async function saveEdits(versionId: string, summary: string, bullets: Record<string, string>) {
  const v = await requireCandidate();
  const [row] = await q<{ content: Resume }>("select content from resume_versions where id=$1 and candidate_id=$2", [versionId, v.candidateId]);
  if (!row) return;
  const resume = row.content;
  resume.summary.text = summary.slice(0, 2000);
  for (const e of resume.experience) e.bullets.forEach((b, i) => { b.text = (bullets[`${e.id}:${i}`] ?? b.text).slice(0, 1000); });
  await q("update resume_versions set content=$1 where id=$2 and candidate_id=$3", [JSON.stringify(resume), versionId, v.candidateId]);
  await audit(v, "update", "resume_versions", versionId);
  revalidatePath("/jobs", "layout");
}

export async function markApplied(jobId: string, versionId: string | null) {
  const v = await requireCandidate();
  const [own] = versionId ? await q("select 1 from resume_versions where id=$1 and candidate_id=$2", [versionId, v.candidateId]) : [true];
  if (!own) return;
  await logApplication(v, v.candidateId, jobId, versionId, null);
  redirect("/applications");
}

export async function setStatus(id: string, status: string) {
  const v = await requireCandidate();
  if (!(statuses as readonly string[]).includes(status)) return;
  const done = await q<{ id: string }>("update applications set status=$1 where id=$2 and candidate_id=$3 returning id", [status, id, v.candidateId]);
  if (!done.length) return;
  await q("insert into application_events (company_id,application_id,status,source) values ($1,$2,$3,'student')", [v.company_id, id, status]);
  await audit(v, "update", "applications", id);
  revalidatePath("/applications");
}

/** Stops reading the student's email: the access is withdrawn at Google and the stored key is deleted. */
export async function disconnectEmail() {
  const v = await requireCandidate();
  const [link] = await q<{ token_enc: string }>("delete from email_links where user_id=$1 returning token_enc", [v.id]);
  if (link) await revoke(unseal(link.token_enc)).catch(() => {});
  revalidatePath("/settings");
}

/**
 * A long-lasting code for the Chrome helper: entered once (or handed over by itself while signed in), valid for a year.
 * It only ever reads this student's own data. reset=true (Settings button) signs out every helper that had an older code.
 */
export async function createExtensionCode(reset = false): Promise<string> {
  const v = await requireCandidate();
  const code = randomBytes(24).toString("base64url");
  if (reset) await q("delete from extension_tokens where user_id=$1", [v.id]);
  await q("insert into extension_tokens (company_id,user_id,token_hash,expires_at) values ($1,$2,$3, now() + interval '365 days')",
    [v.company_id, v.id, createHash("sha256").update(code).digest("hex")]);
  // One per browser the student uses; keep the 5 newest.
  await q(`delete from extension_tokens where user_id=$1 and id not in (select id from extension_tokens where user_id=$1 order by expires_at desc limit 5)`, [v.id]);
  return code;
}

/** Admin only: add a job to the portal's job list. */
export async function addJob(_: { error: string } | null, form: FormData): Promise<{ error: string }> {
  const v = await requireViewer("admin");
  const get = (k: string) => String(form.get(k) ?? "").trim();
  try {
    if (!get("title") || !get("employer") || get("description").length < 40) throw new Error("Add a title, a company and the full job description.");
    const needs = await readNeeds(v, get("description"));
    await saveJob(v, { title: get("title"), employer: get("employer"), location: get("location"), description: get("description"), url: get("url"), source: "Added by admin", needs });
  } catch (e) {
    return { error: message(e) };
  }
  redirect("/admin/jobs");
}

/** "Search again" on the home page. */
export async function searchAgain() {
  const v = await requireCandidate();
  after(() => findJobs(v, true));
  await new Promise((r) => setTimeout(r, 300));
  revalidatePath("/home");
}

/** The student approves one ready job: it is logged as applied with its tailored resume. The page opens the company form. */
export async function approveApplication(jobId: string) {
  const v = await requireCandidate();
  const [m] = await q<{ resume_version_id: string | null; apply_url: string | null }>(
    "select m.resume_version_id, j.apply_url from matches m join jobs j on j.id=m.job_id where m.candidate_id=$1 and m.job_id::text=$2", [v.candidateId, jobId]);
  if (!m) return;
  await logApplication(v, v.candidateId, jobId, m.resume_version_id, m.apply_url);
  revalidatePath("/applications");
}

export async function skipJob(jobId: string) {
  const v = await requireCandidate();
  await q("update matches set dismissed=true where candidate_id=$1 and job_id::text=$2", [v.candidateId, jobId]);
  revalidatePath("/applications");
}

/** The student confirms they really have a skill a job asks for. It is added to their profile as a new version. */
export async function addSkill(name: string, jobId: string) {
  const v = await requireCandidate();
  const skill = name.trim().slice(0, 60);
  if (!skill) return;
  const [p] = await q<{ data: Profile }>("select data from candidate_profiles where candidate_id=$1 order by version desc limit 1", [v.candidateId]);
  if (!p) return;
  const profile = Profile.parse(p.data);
  if (profile.skills.some((s) => s.name.toLowerCase() === skill.toLowerCase())) return;
  profile.skills.push({ name: skill, years: null });
  await q(
    `insert into candidate_profiles (company_id,candidate_id,version,data)
     values ($1,$2,(select coalesce(max(version),0)+1 from candidate_profiles where candidate_id=$2),$3)`,
    [v.company_id, v.candidateId, JSON.stringify(profile)]);
  await audit(v, "update", "candidate_profiles", v.candidateId);
  revalidatePath(`/jobs/${jobId}`);
}
