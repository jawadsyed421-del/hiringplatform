"use server";
// Register, sign in and sign out. Candidate, admin and super admin each have their own sign-in and cookie.
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { type Area, checkPassword, endSession, hashPassword, LOGIN, sameSecret, startSession } from "@/lib/auth";
import { q } from "@/lib/db/local";
import { PORTAL } from "@/lib/seed-data";

export type FormState = { error: string } | null;

// Slows down password guessing: 8 tries per email per 15 minutes.
const tries = new Map<string, { n: number; until: number }>();
function tooMany(key: string) {
  const now = Date.now();
  const t = tries.get(key);
  if (!t || t.until < now) { tries.set(key, { n: 1, until: now + 15 * 60_000 }); return false; }
  t.n += 1;
  return t.n > 8;
}

const Register = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters for the password.").max(200),
});

async function companyId(name: string) {
  const [c] = await q<{ id: string }>("select id from companies where name=$1 order by created_at limit 1", [name]);
  if (c) return c.id;
  const [n] = await q<{ id: string }>("insert into companies (name) values ($1) returning id", [name]);
  return n!.id;
}

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const p = Register.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0]!.message };
  const { name, email, password } = p.data;
  const [taken] = await q("select 1 from users where email=$1", [email]);
  if (taken) return { error: "That email already has an account. Sign in instead." };
  const company = await companyId(PORTAL);
  const id = randomUUID();
  await q("insert into users (id,company_id,role,full_name,email) values ($1,$2,'candidate',$3,$4)", [id, company, name, email]);
  await q("insert into local_credentials (user_id,password_hash) values ($1,$2)", [id, await hashPassword(password)]);
  await q("insert into candidates (company_id,user_id,full_name,email) values ($1,$2,$3,$4)", [company, id, name, email]);
  await startSession("candidate", id);
  redirect("/onboarding");
}

const SignIn = z.object({ email: z.string().trim().toLowerCase(), password: z.string() });
const WRONG = { error: "Email or password is wrong." };

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const { email, password } = SignIn.parse(Object.fromEntries(form));
  if (tooMany(`candidate:${email}`)) return { error: "Too many tries. Wait 15 minutes and try again." };
  const [u] = await q<{ id: string; password_hash: string }>(
    "select u.id, c.password_hash from users u join local_credentials c on c.user_id=u.id where u.email=$1 and u.role='candidate'", [email]);
  if (!u || !(await checkPassword(password, u.password_hash))) return WRONG;
  tries.delete(`candidate:${email}`);
  await startSession("candidate", u.id);
  const [done] = await q("select 1 from candidate_profiles p join candidates c on c.id=p.candidate_id where c.user_id=$1", [u.id]);
  redirect(done ? "/home" : "/onboarding");
}

/** Admin and super admin: the only valid login is the one in .env.local. */
const STAFF = {
  admin: { email: "ADMIN_EMAIL", password: "ADMIN_PASSWORD", role: "company_admin", company: PORTAL, home: "/admin", name: "Admin" },
  super: { email: "SUPER_ADMIN_EMAIL", password: "SUPER_ADMIN_PASSWORD", role: "super_admin", company: "Platform", home: "/super-admin", name: "Super admin" },
} as const;

export async function staffConfigured(area: "admin" | "super") {
  const s = STAFF[area];
  return Boolean(process.env[s.email] && process.env[s.password]);
}

export async function staffSignIn(area: "admin" | "super", _: FormState, form: FormData): Promise<FormState> {
  const s = STAFF[area];
  const wantEmail = (process.env[s.email] ?? "").trim().toLowerCase();
  const wantPassword = process.env[s.password] ?? "";
  if (!wantEmail || !wantPassword) return { error: `Add ${s.email} (an email or a username) and ${s.password} to .env.local, then restart the app.` };
  const { email, password } = SignIn.parse(Object.fromEntries(form));
  if (tooMany(`${area}:${email}`)) return { error: "Too many tries. Wait 15 minutes and try again." };
  // Check both so the time taken does not reveal which one was wrong.
  const emailOk = sameSecret(email, wantEmail);
  const passwordOk = sameSecret(password, wantPassword);
  if (!emailOk || !passwordOk) return { error: "Username or password is wrong." };
  tries.delete(`${area}:${email}`);
  // A plain username is stored as username@<area>.staff.local, because every account row needs an email-shaped id.
  const login = email.includes("@") ? email : `${email}@${area}.staff.local`;
  const [existing] = await q<{ id: string; role: string }>("select id, role from users where email=$1", [login]);
  if (existing && existing.role !== s.role) return { error: "That login is already used by a different kind of account." };
  let id = existing?.id;
  if (!id) {
    id = randomUUID();
    await q("insert into users (id,company_id,role,full_name,email) values ($1,$2,$3,$4,$5)", [id, await companyId(s.company), s.role, s.name, login]);
  }
  await startSession(area, id);
  redirect(s.home);
}

export async function signOut(area: Area) {
  await endSession(area);
  redirect(area === "candidate" ? "/" : LOGIN[area]);
}
