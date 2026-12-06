"use client";
// After an application is sent: counts down and opens the next company form, unless the student stops it.
import { useEffect, useState } from "react";

export function NextJob({ title, employer, left }: { title: string; employer: string; left: number }) {
  const [n, setN] = useState(6);
  const [stopped, setStopped] = useState(false);
  useEffect(() => {
    if (stopped) return;
    if (n === 0) { location.href = "/api/go/next"; return; }
    const t = setTimeout(() => setN(n - 1), 1000);
    return () => clearTimeout(t);
  }, [n, stopped]);
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-control bg-paper p-4" aria-live="polite">
      <p className="min-w-0 flex-1">
        <span className="font-bold">Next: {title} at {employer}.</span>{" "}
        <span className="text-slate">{stopped ? `${left} job${left === 1 ? "" : "s"} still waiting.` : `Opening the form in ${n} seconds. ${left} job${left === 1 ? "" : "s"} left.`}</span>
      </p>
      <a href="/api/go/next" className="rounded-full bg-ink px-5 py-2.5 font-semibold text-white hover:bg-black">Open it now</a>
      {!stopped && <button type="button" onClick={() => setStopped(true)} className="px-3 py-2.5 font-semibold text-slate hover:text-ink">Stop here</button>}
    </div>
  );
}
