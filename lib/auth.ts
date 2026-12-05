// Sign-in for the local demo. Each area has its own cookie, so candidate, admin and super admin never share a session.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { q } from "./db/local";

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number) => Promise<Buffer>;

export type Area = "candidate" | "admin" | "super";
export type Viewer = { id: string; company_id: string; role: string; full_name: string; email: string; area: Area };

const COOKIE: Record<Area, string> = { candidate: "bb_candidate", admin: "bb_admin", super: "bb_super" };
const ROLE: Record<Area, string> = { candidate: "candidate", admin: "company_admin", super: "super_admin" };
export const LOGIN: Record<Area, string> = { candidate: "/login", admin: "/admin/login", super: "/super-admin/login" };
const DAYS = 7;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(password, salt, 64)).toString("hex")}`;
}

export async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  const got = await scrypt(password, Buffer.from(salt!, "hex"), 64);
  return timingSafeEqual(got, Buffer.from(hash!, "hex"));
}

/** Compares without revealing length or content through timing. */
export const sameSecret = (a: string, b: string) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));

export async function startSession(area: Area, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  await q("delete from local_sessions where expires_at < now()");
  await q("insert into local_sessions (token_hash,user_id,area,expires_at) values ($1,$2,$3,$4)", [sha(token), userId, area, expires]);
  (await cookies()).set(COOKIE[area], token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires,
  });
}

export async function endSession(area: Area) {
  const jar = await cookies();
  const token = jar.get(COOKIE[area])?.value;
  if (token) await q("delete from local_sessions where token_hash=$1", [sha(token)]);
  jar.delete(COOKIE[area]);
}

export async function viewer(area: Area): Promise<Viewer | null> {
  const token = (await cookies()).get(COOKIE[area])?.value;
  if (!token) return null;
  const [v] = await q<Omit<Viewer, "area">>(
    `select u.id, u.company_id, u.role, u.full_name, u.email from local_sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.area = $2 and s.expires_at > now() and u.role = $3`, [sha(token), area, ROLE[area]]);
  return v ? { ...v, area } : null;
}

export async function requireViewer(area: Area): Promise<Viewer> {
  const v = await viewer(area);
  if (!v) redirect(LOGIN[area]);
  return v;
}

export type CandidateViewer = Viewer & { candidateId: string };
export async function requireCandidate(): Promise<CandidateViewer> {
  const v = await requireViewer("candidate");
  const [c] = await q<{ id: string }>("select id from candidates where user_id = $1", [v.id]);
  if (!c) redirect(LOGIN.candidate);
  return { ...v, candidateId: c.id };
}

/** For downloads: whoever is signed in, most powerful area first. */
export async function anyViewer(): Promise<Viewer | null> {
  return (await viewer("super")) ?? (await viewer("admin")) ?? (await viewer("candidate"));
}
