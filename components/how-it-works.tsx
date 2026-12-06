"use client";
// "Watch one application, start to finish": scrolling moves through the steps; the phone, the voice ring and the
// messages show what Bench Board is doing at each one. The person in it is made up.
import { useEffect, useRef, useState } from "react";
import { ScoreRing } from "@/components/score-ring";

type Step = { title: string; line: string; say: string[]; from?: "you" };
const STEPS: Step[] = [
  { title: "Upload", line: "Drop in your resume, PDF or Word. That is the only typing you do.", say: ["Got it. Reading maya-chen-resume.pdf"] },
  { title: "Read", line: "The AI picks out your jobs, skills and years. Nothing is invented.", say: ["6 skills found: Java, Spring, AWS, SQL, Docker, React"] },
  { title: "Search", line: "We look through the career pages of about 50 companies for jobs that fit you.", say: ["48 jobs fit your title and city"] },
  { title: "Match", line: "Every job gets a score: what you prove, what is thin, what is missing.", say: ["Best match: Backend Engineer at Northwind Labs, 92"] },
  { title: "Tailor", line: "Your own lines, reworded for each job. Anything made up is thrown out.", say: ["5 resumes tailored, every word traced to yours"] },
  { title: "Fill", line: "Approve, and the company's form opens already filled, resume attached.", say: ["Form filled. Check the 2 orange boxes."] },
  { title: "Submit", line: "You read it and press Submit. The next company's form opens by itself.", say: ["Submitted. Opening form 2 of 5"], from: "you" },
  { title: "Track", line: "Replies land in your Gmail; we spot interviews and get your prep ready.", say: ["Northwind Labs wants to interview you"] },
];

function Screen({ at }: { at: number }) {
  const row = "rounded-xl bg-white/10 px-3 py-2";
  switch (at) {
    case 0: return (
      <div className="grid h-full place-items-center">
        <div className="relative w-36 rounded-xl bg-white p-4 shadow-pop">
          {[90, 60, 80, 70, 50, 85].map((w, i) => <span key={i} className={`mb-2 block h-1.5 rounded-full ${i ? "bg-rule" : "bg-ink"}`} style={{ width: `${w}%` }} />)}
          <span className="scan-line" />
        </div>
      </div>);
    case 1: return (
      <div className="flex flex-wrap content-center gap-2">
        {["Java 6 yr", "Spring 5 yr", "AWS 4 yr", "SQL 6 yr", "Docker 3 yr", "React 2 yr"].map((s, i) => (
          <span key={s} className="rise rounded-full bg-brand px-3 py-1 text-meta font-bold text-ink" style={{ animationDelay: `${i * 90}ms` }}>{s}</span>))}
      </div>);
    case 2: return (
      <div className="space-y-2">
        <p className="num text-score font-extrabold text-glow">48 <span className="text-body font-semibold text-white/70">jobs fit you</span></p>
        {["Northwind Labs", "Example Pay", "Sample Cloud", "Placeholder AI"].map((c, i) => (
          <p key={c} className={`${row} rise flex justify-between`} style={{ animationDelay: `${i * 120}ms` }}><span>{c}</span><span className="text-glow">✓</span></p>))}
      </div>);
    case 3: return (
      <div className="grid h-full place-items-center text-center">
        <div><div className="mx-auto w-fit rounded-full bg-white p-2"><ScoreRing score={92} size={96} /></div>
          <p className="mt-3 font-bold">Backend Engineer</p><p className="text-white/70">Northwind Labs, remote</p></div>
      </div>);
    case 4: return (
      <div className="space-y-3">
        <p className={`${row} text-white/50 line-through`}>Worked on payment services.</p>
        <p className="rounded-xl bg-mint px-3 py-2 font-semibold text-ink">Built Java and Spring payment services on AWS used by 3 teams.</p>
        <p className="text-meta text-glow">Every word traced to your resume</p>
      </div>);
    case 5: return (
      <div className="space-y-2">
        {[["Full name", "Maya Chen"], ["Email", "maya@example.com"], ["Phone", "555 0100"], ["Resume", "Attached, tailored"]].map(([k, v], i) => (
          <div key={k} className="rise" style={{ animationDelay: `${i * 140}ms` }}><p className="text-meta text-white/60">{k}</p><p className={`${row} font-semibold`}>{v}</p></div>))}
        <p className="rounded-xl border border-marigold px-3 py-2 text-meta text-marigold">Country: choose yourself</p>
      </div>);
    case 6: return (
      <div className="grid h-full content-center gap-4 text-center">
        <span className="mx-auto rounded-full bg-brand px-8 py-3 font-bold text-ink ring-8 ring-brand/25">Submit</span>
        <p className="text-white/70">You press this one.</p>
        <p className={row}>Next: Example Pay, form 2 of 5</p>
      </div>);
    default: return (
      <div className="space-y-2">
        <p className="text-meta text-white/60">Inbox</p>
        <div className="rise rounded-xl bg-white p-3 text-ink"><p className="font-bold">Interview invitation</p><p className="text-meta text-slate">Northwind Labs: share your availability</p></div>
        <p className="rounded-xl bg-brand px-3 py-2 text-center font-bold text-ink">Prepare for this interview</p>
      </div>);
  }
}

function VoiceRing({ busy }: { busy: boolean }) {
  const n = 56;
  return (
    <div className={`relative grid size-56 place-items-center ${busy ? "" : "ray-quiet"}`} aria-hidden>
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full">
        {Array.from({ length: n }, (_, i) => (
          <g key={i} transform={`rotate(${(360 / n) * i} 100 100)`}>
            <rect className="ray" x="99" y="8" width="2.4" height={14 + ((i * 7) % 13)} rx="1.2" fill="#86EFAC" style={{ animationDelay: `${(i % 9) * 0.11}s` }} />
          </g>
        ))}
      </svg>
      <div className="grid size-28 place-items-center rounded-full bg-moss text-center ring-1 ring-glow/40">
        <p className="font-extrabold">Bench Board</p>
      </div>
    </div>
  );
}

export function HowItWorks() {
  const box = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    const on = () => {
      const r = box.current!.getBoundingClientRect();
      setP(Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))));
    };
    on();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, []);
  const at = Math.min(STEPS.length - 1, Math.floor(p * (STEPS.length + 0.6)));
  const finished = p > 0.94;
  const said = STEPS.slice(0, at + 1).flatMap((s, i) => s.say.map((t) => ({ t, you: s.from === "you", key: `${i}${t}` }))).slice(-4);

  return (
    <section id="how" ref={box} className="relative" style={{ height: `${STEPS.length * 60 + 120}vh` }} aria-label="How Bench Board works">
      <div className="sticky top-0 flex min-h-screen items-center py-10">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 lg:grid-cols-[19rem_1fr]">
          <div>
            <h2 className="text-page font-extrabold">Watch one application, start to finish.</h2>
            <p className="mt-2 text-slate">Keep scrolling. This is what happens after you upload.</p>
            <div className="mt-4 lg:hidden">
              <ol className="flex gap-1.5" aria-hidden>
                {STEPS.map((s, i) => (
                  <li key={s.title} className={`num grid size-6 place-items-center rounded-full text-meta font-bold ${i < at || finished ? "bg-brand text-ink" : i === at ? "bg-ink text-white" : "bg-rule text-slate"}`}>{i + 1}</li>
                ))}
              </ol>
              <p key={at} className="rise mt-3 font-bold">{finished ? "Done" : STEPS[at].title}<span className="font-normal text-slate"> {finished ? "" : STEPS[at].line}</span></p>
            </div>
            <ol className="mt-6 hidden space-y-1 lg:block">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <span className={`num mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-meta font-bold ${i < at || finished ? "bg-brand text-ink" : i === at ? "bg-ink text-white" : "bg-rule text-slate"}`}>{i + 1}</span>
                  <div className={i === at && !finished ? "" : "py-0.5"}>
                    <p className={`font-bold ${i > at ? "text-slate" : ""}`}>{s.title}</p>
                    {i === at && !finished && <p className="rise text-slate">{s.line}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="relative overflow-hidden rounded-[28px] bg-forest p-6 text-white md:p-8">
            <div className="grid items-center gap-6 md:grid-cols-[auto_1fr]">
              <div className="mx-auto h-[360px] w-[200px] rounded-[38px] border-[6px] border-ink bg-moss p-4 shadow-pop lg:h-[420px] lg:w-[220px]">
                <div className="mx-auto mb-4 h-4 w-20 rounded-full bg-ink" />
                <div key={at} className="rise h-[280px] lg:h-[340px]"><Screen at={at} /></div>
              </div>
              <div className="hidden justify-items-center gap-5 md:grid md:justify-items-start">
                <VoiceRing busy={!finished} />
                <ul className="hidden w-full max-w-sm space-y-2 md:block" aria-live="polite">
                  {said.map((m) => (
                    <li key={m.key} className={`rise w-fit max-w-full rounded-2xl px-4 py-2 ${m.you ? "ml-auto bg-white text-ink" : "bg-moss text-white ring-1 ring-glow/30"}`}>{m.t}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="absolute inset-x-0 bottom-0 h-1 bg-moss"><div className="h-1 bg-brand" style={{ width: `${p * 100}%` }} /></div>

            {finished && (
              <div className="absolute inset-0 grid place-items-center bg-forest/80 p-6">
                <div className="rise w-full max-w-lg rounded-[24px] bg-white p-7 text-ink shadow-pop">
                  <p className="text-slate">Two days later</p>
                  <p className="mt-1 text-page font-extrabold">Interview with Northwind Labs, Thursday 4:00 pm.</p>
                  <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[["Applied", "5"], ["Best match", "92"], ["Your time", "4 min"], ["Prep", "Ready"]].map(([k, v]) => (
                      <div key={k} className="rounded-control bg-paper p-3"><dt className="text-meta text-slate">{k}</dt><dd className="num font-extrabold text-signal">{v}</dd></div>
                    ))}
                  </dl>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
