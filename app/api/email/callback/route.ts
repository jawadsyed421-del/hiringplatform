// Google sends the student back here. We keep an encrypted access key and the email address, nothing else.
import { after } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireCandidate } from "@/lib/auth";
import { q } from "@/lib/db/local";
import { checkReplies } from "@/lib/email/check";
import { accessToken, address, exchange, hasScope, seal } from "@/lib/email/gmail";

export async function GET(req: Request) {
  const v = await requireCandidate();
  const url = new URL(req.url);
  const jar = await cookies();
  const [state, next = "/settings"] = (jar.get("bb_email")?.value ?? "").split("|");
  jar.delete({ name: "bb_email", path: "/api/email" });
  if (!state || url.searchParams.get("state") !== state) redirect(`${next}${next.includes("?") ? "&" : "?"}email=failed`);
  const code = url.searchParams.get("code");
  if (!code) redirect(`${next}${next.includes("?") ? "&" : "?"}email=declined`); // the student clicked Cancel at Google

  let outcome = "connected";
  try {
    const t = await exchange(code, `${url.origin}/api/email/callback`);
    if (!t.refresh_token || !hasScope(t.scope)) outcome = "declined";
    else {
      const mail = await address(await accessToken(t.refresh_token));
      await q(
        `insert into email_links (company_id, user_id, address, token_enc) values ($1,$2,$3,$4)
         on conflict (user_id) do update set address=excluded.address, token_enc=excluded.token_enc, connected_at=now(), checked_at=null`,
        [v.company_id, v.id, mail, seal(t.refresh_token)]);
      after(() => checkReplies(v.id).catch(() => 0));
    }
  } catch {
    outcome = "failed";
  }
  redirect(`${next}${next.includes("?") ? "&" : "?"}email=${outcome}`);
}
