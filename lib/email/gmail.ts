// Gmail, read-only. The student connects once; we keep only an encrypted access key and never the email bodies.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

export const gmailReady = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.EMAIL_TOKEN_KEY);

function key() {
  const secret = process.env.EMAIL_TOKEN_KEY;
  if (!secret || secret.length < 32) throw new Error("EMAIL_TOKEN_KEY must be set to a long random text (at least 32 characters).");
  return createHash("sha256").update(secret).digest();
}

/** AES-256-GCM. The stored text is useless without EMAIL_TOKEN_KEY, which lives only in the server settings. */
export function seal(text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

export function unseal(sealed: string): string {
  const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv!);
  d.setAuthTag(tag!);
  return Buffer.concat([d.update(body!), d.final()]).toString("utf8");
}

export function consentUrl(redirectUri: string, state: string) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code", scope: SCOPE,
    access_type: "offline", prompt: "consent", state,
  }).toString();
  return u.toString();
}

async function token(params: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, ...params }),
  });
  const json = await res.json();
  if (!res.ok) throw Object.assign(new Error(`Google said: ${json.error ?? res.status}`), { code: json.error });
  return json as { access_token: string; refresh_token?: string; scope?: string };
}

export const exchange = (code: string, redirectUri: string) => token({ grant_type: "authorization_code", code, redirect_uri: redirectUri });
export const accessToken = async (refresh: string) => (await token({ grant_type: "refresh_token", refresh_token: refresh })).access_token;
export const hasScope = (scope = "") => scope.split(" ").includes(SCOPE);

export async function revoke(refresh: string) {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refresh)}`, { method: "POST" }).catch(() => {});
}

async function gmail<T>(access: string, path: string): Promise<T> {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, { headers: { authorization: `Bearer ${access}` } });
  if (!res.ok) throw new Error(`Gmail said ${res.status}`);
  return res.json() as Promise<T>;
}

export const address = async (access: string) => (await gmail<{ emailAddress: string }>(access, "profile")).emailAddress;

export async function search(access: string, query: string, max = 40): Promise<string[]> {
  const r = await gmail<{ messages?: { id: string }[] }>(access, `messages?maxResults=${max}&q=${encodeURIComponent(query)}`);
  return (r.messages ?? []).map((m) => m.id);
}

type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[] };
export type Mail = { id: string; from: string; subject: string; date: Date; text: string };

const decode = (data = "") => Buffer.from(data, "base64url").toString("utf8");
const strip = (html: string) => html.replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&");

function bodyText(p: Part): string {
  if (p.mimeType === "text/plain" && p.body?.data) return decode(p.body.data);
  for (const child of p.parts ?? []) { const t = bodyText(child); if (t) return t; }
  if (p.mimeType === "text/html" && p.body?.data) return strip(decode(p.body.data));
  return "";
}

/** The email is read here, in memory, to sort it. Only the subject line is ever saved. */
export async function read(access: string, id: string): Promise<Mail> {
  const m = await gmail<{ id: string; internalDate: string; snippet?: string; payload: Part & { headers?: { name: string; value: string }[] } }>(access, `messages/${id}?format=full`);
  const header = (n: string) => m.payload.headers?.find((h) => h.name.toLowerCase() === n)?.value ?? "";
  return { id: m.id, from: header("from"), subject: header("subject"), date: new Date(Number(m.internalDate)),
    text: (bodyText(m.payload) || m.snippet || "").replace(/\s+/g, " ").slice(0, 8000) };
}
