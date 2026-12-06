import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { button, panel } from "@/components/ui";
import { requireCandidate } from "@/lib/auth";

export const metadata = { title: "Connect your email" };

const points = [
  ["We find the replies for you", "Interview invitations, offers and rejections from the companies you applied to show up in Bench Board by themselves."],
  ["Interview prep is ready when you are", "When a company invites you to interview, we open practice questions for that company and that job."],
  ["Read-only and private", "We only look at emails from companies you applied to, we keep only the subject line, and we never send or delete anything. Disconnect any time in Settings."],
];

export default async function ConnectEmail({ searchParams }: { searchParams: Promise<{ since?: string }> }) {
  await requireCandidate();
  const next = `/searching?since=${Number((await searchParams).since) || Date.now()}`;
  return (
    <>
      <PageTitle title="One last step: connect your email" intro="Companies answer by email. Connect your Gmail so Bench Board can tell you when they reply." />
      <section className={`${panel} max-w-3xl p-6 md:p-8`}>
        <ul className="space-y-4">
          {points.map(([t, d]) => <li key={t}><p className="font-bold">{t}</p><p className="text-slate">{d}</p></li>)}
        </ul>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <a href={`/api/email/connect?next=${encodeURIComponent(next)}`} className={button}>Connect Gmail</a>
          <Link href={next} className="font-semibold text-slate underline">Skip for now</Link>
        </div>
      </section>
    </>
  );
}
