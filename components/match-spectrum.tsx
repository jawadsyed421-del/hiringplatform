"use client";
import { useState } from "react";
import { weight, type Requirement } from "@/lib/match/score";

const word = { proven: "Proven", partial: "Partial", missing: "Missing" };

export function MatchSpectrum({ reqs, size = "compact" }: { reqs: Requirement[]; size?: "compact" | "full" }) {
  const [tip, setTip] = useState<{ r: Requirement; x: number; y: number } | null>(null);
  const full = size === "full";
  return (
    <div className="w-full" onMouseLeave={() => setTip(null)}>
      <div className="flex gap-0.5">
        {reqs.map((r) => {
          const show = (el: HTMLElement) => { const b = el.getBoundingClientRect(); setTip({ r, x: b.left, y: b.bottom + 6 }); };
          return (
            <div key={r.label} style={{ flexGrow: weight(r), flexBasis: 0 }} className="min-w-0">
              <button type="button" aria-label={`${r.label}: ${word[r.status]}. ${r.evidence ?? "Not found in profile"}`}
                onMouseEnter={(e) => show(e.currentTarget)} onFocus={(e) => show(e.currentTarget)} onBlur={() => setTip(null)}
                className={`block w-full seg-${r.status} ${full ? "h-6" : "h-1.5"}`} />
              {full && <span className="mt-1 block truncate text-meta text-slate">{r.label}</span>}
            </div>
          );
        })}
      </div>
      {tip && (
        <div role="tooltip" style={{ left: tip.x, top: tip.y }} className="fixed z-20 w-64 whitespace-normal rounded-control border border-rule bg-surface p-3 shadow-pop">
          <p className="font-semibold">{tip.r.label} ({tip.r.must ? "must have" : "nice to have"})</p>
          <p>{word[tip.r.status]}</p>
          <p className="text-slate">{tip.r.evidence ?? "Not found in profile"}</p>
        </div>
      )}
    </div>
  );
}
