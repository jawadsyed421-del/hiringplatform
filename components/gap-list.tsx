"use client";
import { useState, useTransition } from "react";
import { addSkill } from "@/app/actions";
import { panel } from "@/components/ui";

/** Raises the match only with skills the student confirms they really have. Nothing is added for them. */
export function GapList({ jobId, gaps }: { jobId: string; gaps: { label: string; must: boolean }[] }) {
  const [busy, start] = useTransition();
  const [added, setAdded] = useState<string[]>([]);
  if (gaps.length === 0) return (
    <section className={`${panel} border-l-4 !border-l-brand p-6`}><h2 className="font-bold">No gaps</h2><p className="mt-1 text-slate">Your resume shows everything this job asks for.</p></section>
  );
  return (
    <section className={`${panel} border-l-4 !border-l-marigold p-6`}>
      <h2 className="font-bold">Raise your match</h2>
      <p className="mt-1 text-slate">Your resume does not show these yet. If you really have one, add it and the score goes up. Only add what you could talk about in an interview.</p>
      <ul className="mt-4 space-y-2">
        {gaps.map((g) => (
          <li key={g.label} className="flex items-center justify-between gap-3">
            <span><span className="font-semibold">{g.label}</span>{g.must && <span className="text-slate"> (must have)</span>}</span>
            {added.includes(g.label) ? <span className="font-semibold text-signal">Added</span> : (
              <button type="button" disabled={busy} onClick={() => start(async () => { await addSkill(g.label, jobId); setAdded((a) => [...a, g.label]); })}
                className="shrink-0 rounded-full border border-rule bg-surface px-3 py-1 font-semibold hover:border-ink">I have this</button>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-meta text-slate">If you do not have it yet, the interview prep for this job shows how to talk about what you have instead.</p>
    </section>
  );
}
