// What companies replied, found in the student's connected email.
import Link from "next/link";
import { after } from "next/server";
import { disconnectEmail } from "@/app/actions";
import { NextJob } from "@/components/next-job";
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

/** Shown after "Log as applied" in the helper. */
export async function AppliedNote({ userId, app, next }: { userId: string; app?: Application; next?: { title: string; employer: string; left: number } }) {
  if (!app) return null;
  const [link] = await q("select 1 from email_links where user_id=$1", [userId]);
  return (
    <section role="status" className={`${panel} mb-8 border-l-8 border-l-signal p-6`}>
      <p className="text-section font-bold">You applied for {app.job} at {app.employer}.</p>
      {link ? (
        <p className="mt-2 text-read text-slate">We are watching your Gmail. When {app.employer} replies, it shows up here and on Home, and if they invite you to interview, your interview prep is ready.</p>
      ) : (
        <>
          <p className="mt-2 text-read text-slate">Connect your Gmail and we tell you when {app.employer} replies, with interview prep ready if they invite you.</p>
          {gmailReady() && <a href="/api/email/connect?next=/applications" className={`${button} mt-4`}>Connect Gmail</a>}
        </>
      )}
      {next && <NextJob {...next} />}
    </section>
  );
}

/** Home: the latest messages companies sent, found in the student's Gmail. */
export async function CompanyMessages({ userId, candidateId }: { userId: string; candidateId: string }) {
  const [link] = await q<{ address: string }>("select address from email_links where user_id=$1", [userId]);
  const mail = await q<{ id: string; job_id: string; employer: string; job: string; status: string; note: string; on: string }>(
    `select e.id, j.id job_id, j.employer, j.title job, e.status::text status, e.note, to_char(e.at,'YYYY-MM-DD') "on"
     from application_events e join applications a on a.id=e.application_id join jobs j on j.id=a.job_id
     where a.candidate_id=$1 and e.source='email' order by e.at desc limit 6`, [candidateId]);
  return (
    <section className="mt-12">
      <h2 className="mb-4 text-section font-bold">Messages from companies</h2>
      {mail.length ? (
        <ul className={`${panel} divide-y divide-rule`}>
          {mail.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div className="min-w-0">
                <p className="font-bold">{m.employer} <span className="font-normal text-slate">about {m.job}</span></p>
                <p className="text-slate"><span className="num">{m.on}</span> {m.note}</p>
              </div>
              {m.status === "interview" && <Link href={`/prep?job=${m.job_id}`} className={buttonGreen}>Prepare</Link>}
            </li>
          ))}
        </ul>
      ) : link ? (
        <p className={`${panel} p-6 text-slate`}>No replies yet. We check {link.address} for messages from the companies you applied to.</p>
      ) : (
        <div className={`${panel} p-6`}>
          <p className="text-slate">Connect your Gmail and replies from companies (interview invitations, offers, rejections) show up here by themselves.</p>
          {gmailReady() ? <a href="/api/email/connect?next=/home" className={`${button} mt-4`}>Connect Gmail</a> : <p className="mt-2 text-slate">Coming soon.</p>}
        </div>
      )}
    </section>
  );
}
