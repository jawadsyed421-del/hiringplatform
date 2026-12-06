import { ExtensionCode } from "@/components/extension-code";
import { HelperState } from "@/components/helper-link";
import { PageTitle } from "@/components/page-title";
import { EmailPanel } from "@/components/replies";
import { panel } from "@/components/ui";
import { requireCandidate } from "@/lib/auth";

const steps = [
  ["Add Bench Board to Chrome, once", "It is a small add-on for the Chrome browser. It connects itself to your account while you are signed in here. There is nothing to copy or paste."],
  ["Approve a job", "On Applications, click Approve and apply. The company's application form opens."],
  ["The form fills itself", "Your details go in and the resume made for that job is attached. Anything it is not sure about is marked in orange for you."],
  ["Check and submit", "Read the form, fix anything, and press the company's Submit button yourself."],
];

export default async function Settings({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const v = await requireCandidate();
  return (
    <>
      <PageTitle title="Settings" />
      <div className="grid max-w-3xl gap-6">
        <EmailPanel userId={v.id} next="/settings" result={(await searchParams).email} />
        <section className={`${panel} p-6 md:p-8`}>
          <h2 className="text-section font-bold">Fill job applications automatically</h2>
          <div className="mt-2"><HelperState /></div>
          <p className="mt-2 text-read text-slate">
            Works on company forms run by Greenhouse, Lever and Ashby. It never presses Submit, and it does not run on LinkedIn, Indeed or Glassdoor.
          </p>
          <ol className="mt-6 space-y-5">
            {steps.map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="num grid size-8 shrink-0 place-items-center rounded-full bg-brand font-bold">{i + 1}</span>
                <div><p className="font-bold">{t}</p><p className="text-slate">{d}</p></div>
              </li>
            ))}
          </ol>
          <details className="mt-8 rounded-control bg-paper p-5">
            <summary className="cursor-pointer font-semibold">The helper did not connect by itself?</summary>
            <p className="mt-2 text-slate">Create a code, open the helper from the Chrome toolbar and paste it once. The helper remembers it. Creating a new code disconnects helpers that used an older one.</p>
            <div className="mt-3"><ExtensionCode /></div>
          </details>
          <p className="mt-6 text-slate">
            Want to try it first without applying anywhere?{" "}
            <a className="font-semibold text-signal underline" href="/practice-form" target="_blank">Open the practice form</a>. It is a pretend job application that only exists for testing. Nothing on it is sent anywhere.
          </p>
        </section>
      </div>
    </>
  );
}
