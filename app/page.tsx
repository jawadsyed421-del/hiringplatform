import Link from "next/link";
import { Logo } from "@/components/logo";
import { MatchSpectrum } from "@/components/match-spectrum";
import { ScoreRing } from "@/components/score-ring";
import { button, button2, panel } from "@/components/ui";
import { anyViewer } from "@/lib/auth";
import type { Requirement } from "@/lib/match/score";

const sample: Requirement[] = [
  { label: "React", must: true, status: "proven", evidence: "4 years, listed under Northwind Labs" },
  { label: "TypeScript", must: true, status: "proven", evidence: "3 years" },
  { label: "Testing", must: true, status: "partial", evidence: "Mentioned once, no years given" },
  { label: "Node.js", must: false, status: "proven", evidence: "2 years" },
  { label: "AWS", must: false, status: "missing", evidence: null },
];

const features = [
  ["See your match for every job", "Each job shows a score and a bar of what it asks for: green where your resume proves it, striped where it is thin, empty where it is missing."],
  ["Tailor without inventing", "The AI rewords your own bullets to fit the job. Any line that adds a number, tool or employer you never wrote is rejected and your original is kept."],
  ["Practise the interview", "Get questions built from the job and your resume. Answer by typing or speaking, then see what was strong, what was missing and a better answer."],
  ["Fill applications faster", "The Chrome extension fills your name, contact details and resume on the form. You read it and press submit yourself."],
];

const steps = [
  ["Create your account", "Your data is yours. Nobody else who signs up can see it."],
  ["Upload your resume", "PDF or Word. We read it and fill your profile, and flag anything worth a second look."],
  ["Pick jobs and apply", "Start with your best matches, tailor, practise, and track every application in one place."],
];

export default async function Landing() {
  const signedIn = Boolean(await anyViewer());
  return (
    <div className="overflow-x-clip">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 rounded-full border border-rule bg-surface/80 p-1 shadow-card backdrop-blur md:flex">
          {[["How it works", "#how"], ["Features", "#features"]].map(([l, h]) => (
            <a key={h} href={h} className="rounded-full px-4 py-2 font-semibold text-slate hover:bg-paper hover:text-ink">{l}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {signedIn ? <Link href="/home" className={button}>Open my dashboard</Link> : <>
            <Link href="/login" className="px-3 py-2 font-semibold">Sign in</Link>
            <Link href="/register" className={button}>Get started</Link>
          </>}
        </div>
      </header>

      <main>
        <section className="glow mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-12 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-rule bg-surface px-3 py-1.5 font-semibold shadow-card">
              <span className="size-2 rounded-full bg-brand" aria-hidden />For students and job seekers
            </p>
            <h1 className="mt-6 text-hero font-extrabold">Know where you stand before you apply.</h1>
            <p className="mt-6 max-w-xl text-read text-slate">
              Upload your resume once. See how well you match every open job, tailor your resume without making anything up, and practise the interview before it happens.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className={`${button} px-6 py-3 text-read`}>Create your account</Link>
              <a href="#how" className={`${button2} px-6 py-3 text-read`}>See how it works</a>
            </div>
          </div>

          {/* A still picture of the real match screen, built from the same parts. */}
          <div className="relative" aria-label="Example of a job match">
            <div className={`${panel} p-6`}>
              <div className="flex items-center gap-4">
                <ScoreRing score={78} size={76} />
                <div>
                  <p className="text-section font-bold">Frontend Developer</p>
                  <p className="text-slate">Example Co, remote</p>
                </div>
              </div>
              <div className="mt-6"><MatchSpectrum reqs={sample} size="full" /></div>
              <div className="mt-6 rounded-control bg-paper p-4">
                <p className="font-semibold">Tailored line</p>
                <p className="mt-1 text-read">Built and tested React and TypeScript screens used by 3 internal teams.</p>
                <p className="mt-2 text-meta text-signal">Every word traced to your resume</p>
              </div>
            </div>
            <div className={`${panel} absolute -bottom-10 -right-4 hidden w-56 p-4 xl:block`}>
              <p className="text-meta text-slate">Interview practice</p>
              <p className="mt-1 font-bold">Answer scored 4 of 5</p>
              <p className="text-meta text-slate">Add one result with a number.</p>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="max-w-2xl text-page font-extrabold">Everything you need between finding a job and getting the interview.</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {features.map(([t, d]) => (
              <article key={t} className={`${panel} p-7`}>
                <h3 className="text-section font-bold">{t}</h3>
                <p className="mt-2 text-read text-slate">{d}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-page font-extrabold">Three steps to your first application</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map(([t, d], i) => (
              <li key={t} className="border-t-2 border-ink pt-5">
                <span className="num text-score font-extrabold text-signal">{i + 1}</span>
                <h3 className="mt-2 text-section font-bold">{t}</h3>
                <p className="mt-2 text-read text-slate">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20">
          <div className="glow overflow-hidden rounded-[28px] bg-ink px-8 py-14 text-white md:px-14">
            <h2 className="max-w-xl text-page font-extrabold">Upload your resume and see your first matches in a few minutes.</h2>
            <Link href="/register" className={`${button} mt-8 bg-brand text-ink hover:bg-glow`}>Create your account</Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-slate">
          <Logo />
          <p>Spectra Tech Shapers LLC</p>
          <p className="flex gap-4"><Link href="/admin/login" className="hover:text-ink">Admin</Link></p>
        </div>
      </footer>
    </div>
  );
}
