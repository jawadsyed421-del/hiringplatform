// Sends the student to Google to allow read-only access to their Gmail.
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireCandidate } from "@/lib/auth";
import { consentUrl, gmailReady } from "@/lib/email/gmail";

const back = (next: string | null) => (next === "/home" || next === "/settings" || next === "/applications" ? next : "/settings");

export async function GET(req: Request) {
  await requireCandidate();
  const url = new URL(req.url);
  const next = back(url.searchParams.get("next"));
  if (!gmailReady()) redirect(`${next}?email=unavailable`);
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set("bb_email", `${state}|${next}`, { httpOnly: true, secure: url.protocol === "https:", sameSite: "lax", maxAge: 600, path: "/api/email" });
  redirect(consentUrl(`${url.origin}/api/email/callback`, state));
}
