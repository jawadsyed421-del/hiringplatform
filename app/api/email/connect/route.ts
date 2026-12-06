// Sends the student to Google to allow read-only access to their Gmail.
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireCandidate } from "@/lib/auth";
import { consentUrl, gmailReady } from "@/lib/email/gmail";

/** Only our own pages, so the link cannot send the student somewhere else afterwards. */
const back = (next: string | null) => (next && /^\/(home|settings|applications|searching\?since=\d+)$/.test(next) ? next : "/settings");

export async function GET(req: Request) {
  await requireCandidate();
  const url = new URL(req.url);
  const next = back(url.searchParams.get("next"));
  if (!gmailReady()) redirect(`${next}${next.includes("?") ? "&" : "?"}email=unavailable`);
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set("bb_email", `${state}|${next}`, { httpOnly: true, secure: url.protocol === "https:", sameSite: "lax", maxAge: 600, path: "/api/email" });
  redirect(consentUrl(`${url.origin}/api/email/callback`, state));
}
