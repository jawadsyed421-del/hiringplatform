"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { answerQuestion, finishPrep } from "@/app/prep-actions";
import { button, button2, input, panel } from "@/components/ui";
import type { Answer, Feedback, Question, Report } from "@/lib/prep";

type Recognition = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null };
type RecognitionCtor = new () => Recognition;

const kindName = { technical: "Technical", project: "Your projects", behavioural: "Behavioural" };

function FeedbackCard({ f }: { f: Feedback }) {
  return (
    <div className="mt-5 space-y-4 rounded-control bg-paper p-5">
      <p className="text-section font-extrabold"><span className="num">{f.score}</span> / 5</p>
      {f.strengths.length > 0 && <div><p className="font-bold text-signal">What worked</p><ul className="mt-1 list-disc pl-5">{f.strengths.map((s) => <li key={s}>{s}</li>)}</ul></div>}
      {f.gaps.length > 0 && <div><p className="font-bold text-marigold">What was missing</p><ul className="mt-1 list-disc pl-5">{f.gaps.map((s) => <li key={s}>{s}</li>)}</ul></div>}
      <div><p className="font-bold">A stronger answer</p><p className="mt-1 text-read">{f.better_answer}</p>
        <p className="mt-1 text-meta text-slate">Built only from your resume and your answer.</p></div>
    </div>
  );
}

function Tips({ tips, employer }: { tips: string[]; employer: string | null }) {
  if (!tips.length) return null;
  return (
    <details open className={`${panel} mt-6 p-6`}>
      <summary className="cursor-pointer text-section font-bold">How to approach {employer ?? "this interview"}</summary>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-read">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
      <p className="mt-3 text-meta text-slate">Based on the job ad and your resume only.</p>
    </details>
  );
}

export function PrepSession({ id, title, questions, answers, report, tips, employer }: { id: string; title: string; questions: Question[]; answers: Answer[]; report: Report | null; tips: string[]; employer: string | null }) {
  const done = new Map(answers.map((a) => [a.index, a]));
  const firstOpen = questions.findIndex((_, i) => !done.has(i));
  const [i, setI] = useState(firstOpen === -1 ? 0 : firstOpen);
  const [text, setText] = useState(done.get(i)?.answer ?? "");
  const [fresh, setFresh] = useState<Map<number, Feedback>>(new Map());
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const [listening, setListening] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const rec = useRef<Recognition | null>(null);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
    setCanSpeak(Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition));
  }, []);

  const feedback = fresh.get(i) ?? done.get(i)?.feedback;
  const answeredCount = new Set([...done.keys(), ...fresh.keys()]).size;
  const q = questions[i]!;

  const go = (n: number) => { rec.current?.stop(); setI(n); setText(done.get(n)?.answer ?? ""); setError(""); };
  const mic = () => {
    if (listening) { rec.current?.stop(); return; }
    const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "en-US"; r.continuous = true; r.interimResults = false;
    const before = text ? `${text} ` : "";
    let said = "";
    r.onresult = (e) => {
      for (let k = e.resultIndex; k < e.results.length; k++) if (e.results[k]!.isFinal) said += e.results[k]![0].transcript + " ";
      setText(before + said.trim());
    };
    r.onend = () => setListening(false);
    rec.current = r; r.start(); setListening(true);
  };
  const submit = () => start(async () => {
    rec.current?.stop(); setError("");
    const r = await answerQuestion(id, i, text);
    if ("error" in r) setError(r.error); else setFresh((m) => new Map(m).set(i, r.feedback));
  });

  if (report) {
    return (
      <>
        <Link href="/prep" className="font-semibold text-slate hover:text-ink">Back to interview prep</Link>
        <h1 className="mt-4 text-page font-extrabold">Your report</h1>
        <p className="text-read text-slate">{title}</p>
        <Tips tips={tips} employer={employer} />
        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_2fr]">
          <section className={`${panel} p-8 text-center`}>
            <p className="text-slate">Overall</p>
            <p className="num text-hero font-extrabold">{report.average}</p>
            <p className="text-slate">out of 5, across {answers.length} answer{answers.length === 1 ? "" : "s"}</p>
          </section>
          <section className={`${panel} p-6`}>
            <h2 className="text-section font-bold">By topic, weakest first</h2>
            <ul className="mt-4 space-y-3">
              {report.topics.map((t) => (
                <li key={t.topic}>
                  <div className="flex justify-between"><span className="font-semibold">{t.topic}</span><span className="num">{t.average} / 5</span></div>
                  <div className="mt-1 h-2 rounded-full bg-mint"><div className="h-2 rounded-full bg-brand" style={{ width: `${(t.average / 5) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <h2 className="mb-4 mt-10 text-section font-bold">Your answers</h2>
        <ol className="space-y-4">
          {questions.map((qq, n) => { const a = done.get(n); return (
            <li key={n} className={`${panel} p-6`}>
              <p className="text-meta text-slate">{kindName[qq.kind]}, {qq.topic}</p>
              <p className="mt-1 text-read font-bold">{qq.question}</p>
              {a ? <><p className="mt-3 whitespace-pre-wrap text-slate">{a.answer}</p><FeedbackCard f={a.feedback} /></> : <p className="mt-2 text-slate">Skipped</p>}
            </li>
          ); })}
        </ol>
      </>
    );
  }

  return (
    <>
      <Link href="/prep" className="font-semibold text-slate hover:text-ink">Back to interview prep</Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-page font-extrabold">Practice interview</h1><p className="text-read text-slate">{title}</p></div>
        <p className="num font-semibold">{answeredCount} of {questions.length} answered</p>
      </div>
      <Tips tips={tips} employer={employer} />
      <nav aria-label="Questions" className="mt-6 flex flex-wrap gap-2">
        {questions.map((_, n) => {
          const has = done.has(n) || fresh.has(n);
          return <button key={n} type="button" onClick={() => go(n)} aria-current={n === i ? "step" : undefined} aria-label={`Question ${n + 1}${has ? ", answered" : ""}`}
            className={`num size-10 rounded-full font-bold ${n === i ? "bg-ink text-white" : has ? "bg-brand" : "border border-rule bg-surface"}`}>{n + 1}</button>;
        })}
      </nav>
      <section className={`${panel} mt-6 p-6 md:p-8`}>
        <p className="text-slate">{kindName[q.kind]}, {q.topic}</p>
        <h2 className="mt-2 text-section font-bold md:text-page">{q.question}</h2>
        <label htmlFor="answer" className="sr-only">Your answer</label>
        <textarea id="answer" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your answer, or use the microphone."
          className={`${input} mt-6 resize-y text-read`} />
        <div className="mt-4 flex flex-wrap gap-3">
          {canSpeak && <button type="button" onClick={mic} aria-pressed={listening} className={`${button2} ${listening ? "!border-brick !text-brick" : ""}`}>
            <span aria-hidden className={`size-2.5 rounded-full ${listening ? "animate-pulse bg-brick" : "bg-slate"}`} />{listening ? "Stop recording" : "Answer by speaking"}</button>}
          <button type="button" onClick={submit} className={button} disabled={busy || listening}>{busy ? "Checking your answer" : feedback ? "Check again" : "Get feedback"}</button>
          {i < questions.length - 1 && <button type="button" onClick={() => go(i + 1)} className={button2}>Next question</button>}
        </div>
        {error && <p role="alert" className="mt-4 rounded-control bg-brick/10 px-3 py-2 font-semibold text-brick">{error}</p>}
        {feedback && !busy && <FeedbackCard f={feedback} />}
      </section>
      <div className="mt-6 flex justify-end">
        <button type="button" className={button} disabled={busy || answeredCount === 0} onClick={() => start(() => finishPrep(id))}>Finish and see report</button>
      </div>
    </>
  );
}
