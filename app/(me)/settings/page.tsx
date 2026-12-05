import { ExtensionCode } from "@/components/extension-code";
import { PageTitle } from "@/components/page-title";
import { panel } from "@/components/ui";

const steps = [
  ["Install the helper in Chrome", "It is a small add-on for the Chrome browser. Your admin gives you the folder; in Chrome open chrome://extensions, turn on Developer mode, click Load unpacked and choose it."],
  ["Connect it to your account", "Click Create connection code below, copy the code, open the helper from the Chrome toolbar and paste it. This tells the helper whose details to use. The code stops working after 8 hours."],
  ["Open a company's application form", "When you apply on a company website, click the helper and then Fill this page. It types your name, contact details and answers, and attaches your resume."],
  ["Check and submit", "Read the form, fix anything, and press the company's Submit button yourself."],
];

export default function Settings() {
  return (
    <>
      <PageTitle title="Settings" />
      <section className={`${panel} max-w-3xl p-6 md:p-8`}>
        <h2 className="text-section font-bold">Fill job applications automatically</h2>
        <p className="mt-2 text-read text-slate">
          Company application forms ask for the same things again and again. The Chrome helper fills them in for you from your profile, so you only check and submit.
        </p>
        <ol className="mt-6 space-y-5">
          {steps.map(([t, d], i) => (
            <li key={t} className="flex gap-4">
              <span className="num grid size-8 shrink-0 place-items-center rounded-full bg-brand font-bold">{i + 1}</span>
              <div><p className="font-bold">{t}</p><p className="text-slate">{d}</p></div>
            </li>
          ))}
        </ol>
        <div className="mt-8 rounded-control bg-paper p-5">
          <ExtensionCode />
        </div>
        <p className="mt-6 text-slate">
          Want to try it first without applying anywhere?{" "}
          <a className="font-semibold text-signal underline" href="/practice-form" target="_blank">Open the practice form</a>. It is a pretend job application that only exists for testing. Nothing on it is sent anywhere.
        </p>
      </section>
    </>
  );
}
