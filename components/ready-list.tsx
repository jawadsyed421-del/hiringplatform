"use client";
import { useTransition } from "react";
import { approveApplication, skipJob } from "@/app/actions";
import { MatchSpectrum } from "@/components/match-spectrum";
import { ScoreRing } from "@/components/score-ring";
import { button2, panel } from "@/components/ui";
import type { Ready } from "@/lib/auto/ready";

function Card({ r }: { r: Ready }) {
  const [busy, start] = useTransition();
  const gaps = r.reqs.filter((x) => x.status !== "proven").map((x) => x.label);
  return (
    <li className={`${panel} p-6`}>
      <div className="flex items-start gap-4">
        <ScoreRing score={r.score} size={56} />
        <div className="min-w-0 flex-1">
          <a href={`/jobs/${r.job_id}`} className="text-read font-bold hover:underline">{r.title}</a>
          <p className="text-slate">{r.employer}{r.location ? `, ${r.location}` : ""}</p>
        </div>
      </div>
      <div className="mt-4"><MatchSpectrum reqs={r.reqs} /></div>
      {gaps.length > 0 && <p className="mt-3 text-slate">Not shown in your resume yet: {gaps.join(", ")}. <a href={`/jobs/${r.job_id}`} className="font-semibold text-ink underline">Close the gap</a></p>}
      <div className="mt-5 flex flex-wrap gap-2">
        {/* A real link, so the browser opens the company form in a new tab; the click also logs the application. */}
        {r.url ? (
          <a href={r.url} target="_blank" rel="noreferrer" aria-disabled={busy} onClick={() => start(() => approveApplication(r.job_id))}
            className="rounded-full bg-ink px-5 py-2.5 font-semibold text-white hover:bg-black">Approve and apply</a>
        ) : (
          <button type="button" disabled={busy} onClick={() => start(() => approveApplication(r.job_id))} className="rounded-full bg-ink px-5 py-2.5 font-semibold text-white">Approve</button>
        )}
        <a href={`/api/resume/${r.version}?format=pdf`} className={button2}>Tailored resume</a>
        <a href={`/prep?job=${r.job_id}`} className={button2}>Prepare</a>
        <button type="button" disabled={busy} onClick={() => start(() => skipJob(r.job_id))} className="px-3 py-2.5 font-semibold text-slate hover:text-ink">Skip</button>
      </div>
    </li>
  );
}

export function ReadyList({ items }: { items: Ready[] }) {
  return <ul className="grid gap-4 lg:grid-cols-2">{items.map((r) => <Card key={r.job_id} r={r} />)}</ul>;
}
