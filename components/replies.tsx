// What companies replied, found in the student's connected email.
import Link from "next/link";
import { after } from "next/server";
import { disconnectEmail } from "@/app/actions";
import { button, button2, buttonGreen, panel } from "@/components/ui";
import { q } from "@/lib/db/local";
import type { Application } from "@/lib/db/queries";
import { checkReplies, repliesDue } from "@/lib/email/check";
import { gmailReady } from "@/lib/email/gmail";

/** Looks for new replies in the background after the page has answered. */
export async function keepRepliesFresh(userId: string) {
  if (await repliesDue(userId).catch(() => false)) after(() => checkReplies(userId).catch(() => 0));
}

/** Interviews and offers first, each with the next thing to do. */
export function ReplyAlerts({ apps }: { apps: Application[] }) {
  const hot = apps.filter((a) => a.status === "interview" || a.status === "offer");
  if (!hot.length) return null;
  return (
    <ul className="mb-8 grid gap-3">
      {hot.map((a) => (
        <li key={a.id} className={`${panel} flex flex-wrap items-center justify-between gap-4 border-l-8 border-l-signal p-5`}>
          <div>
            <p className="text-read font-bold">{a.status === "offer" ? `Offer from ${a.employer}` : `${a.employer} wants to interview you`}</p>
            <p className="text-slate">{a.job}{a.news_on ? `. Found in your email on ${a.news_on}.` : "."}</p>
          </div>
          {a.status === "interview"
            ? <Link href={`/prep?job=${a.job_id}`} className={buttonGreen}>Prepare for this interview</Link>
            : <Link href={`/jobs/${a.job_id}`} className={button2}>See the job</Link>}
        </li>
      ))}
    </ul>
  );
}

const MESSAGES: Record<string, string> = {
  connected: "Your email is connected. Replies from companies will show up on Applications.",
  declined: "Email was not connected. To track replies, click Connect Gmail and allow reading.",
  failed: "Connecting your email did not work. Please try again.",
  unavailable: "Email connection is not switched on for this site yet.",
};

/** For Settings and Applications: connected address, or a Connect Gmail button. */
export async function EmailPanel({ userId, next, result }: { userId: string; next: string; result?: string }) {
  const [link] = await q<{ address: string; checked: string | null }>(
    "select address, to_char(checked_at,'YYYY-MM-DD HH24:MI') checked from email_links where user_id=$1", [userId]);
  return (
    <section className={`${panel} p-6`}>
      <h2 className="text-section font-bold">Track replies from companies</h2>
      {result && MESSAGES[result] && <p role="status" className="mt-2 font-semibold">{MESSAGES[result]}</p>}
      {link ? (
        <>
          <p className="mt-2 text-slate">Connected: <span className="font-semibold text-ink">{link.address}</span>{link.checked ? `. Last checked ${link.checked}.` : "."}</p>
          <p className="mt-1 text-slate">We read only emails from companies you applied to, to see if they confirmed, invited you to interview, made an offer or said no. We save the subject line only.</p>
          <form action={disconnectEmail} className="mt-4"><button className={button2}>Disconnect email</button></form>
        </>
      ) : gmailReady() ? (
        <>
          <p className="mt-2 text-slate">Connect your Gmail and we tell you when a company replies: interview invitations, offers and rejections, with interview prep ready for you. Read-only: we never send or delete anything.</p>
          <a href={`/api/email/connect?next=${next}`} className={`${button} mt-4`}>Connect Gmail</a>
        </>
      ) : (
        <p className="mt-2 text-slate">Coming soon. Until then, change the status of an application yourself.</p>
      )}
    </section>
  );
}
