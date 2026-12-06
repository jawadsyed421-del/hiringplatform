// Pictures of the work the AI is doing: a step list with icons, a moving bar, and counts.
import type { ReactNode } from "react";

const paths: Record<string, ReactNode> = {
  file: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>,
  spark: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />,
  brief: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5h6v2M3 12h18" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  filter: <path d="M3 5h18l-7 8v6l-4 2v-8z" />,
  read: <><path d="M3 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H3zM21 5h-7a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h7z" /></>,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  pen: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  check: <path d="m5 12 5 5 9-10" />,
};

export function Icon({ name, className = "size-5" }: { name: keyof typeof paths | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {paths[name]}
    </svg>
  );
}

export type Step = { icon: string; title: string; detail?: string; state: "done" | "now" | "later" };

/** A list of steps: done ones ticked, the current one with a moving bar, later ones faded. */
export function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((s) => (
        <li key={s.title} className={`flex items-center gap-4 rounded-control border p-4 transition-colors ${s.state === "now" ? "border-brand bg-mint/60" : s.state === "done" ? "border-rule bg-surface" : "border-rule bg-surface opacity-50"}`}>
          <span className={`grid size-10 shrink-0 place-items-center rounded-full ${s.state === "done" ? "bg-brand text-ink" : s.state === "now" ? "bg-ink text-white" : "bg-paper text-slate"}`}>
            <Icon name={s.state === "done" ? "check" : s.icon} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">{s.title}</p>
            {s.detail && <p className="text-slate">{s.detail}</p>}
            {s.state === "now" && <div className="busy-bar mt-2 h-1.5 rounded-full bg-rule" role="progressbar" aria-label={`${s.title}, working`} />}
          </div>
          <span className="sr-only">{s.state === "done" ? "Done" : s.state === "now" ? "Working" : "Waiting"}</span>
        </li>
      ))}
    </ol>
  );
}

/** Horizontal bars with the value written next to each, so the numbers can be read without the bars. */
export function Bars({ rows, unit }: { rows: { label: string; value: number }[]; unit: string }) {
  const top = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2">
      {rows.map((r, i) => (
        <li key={r.label} className="grid grid-cols-[8rem_1fr_3.5rem] items-center gap-3">
          <span className="truncate font-semibold" title={r.label}>{r.label}</span>
          <span className="h-3 rounded-full bg-paper">
            <span className="bar-grow block h-3 rounded-full bg-brand" style={{ width: `${Math.max(6, (r.value / top) * 100)}%`, animationDelay: `${i * 80}ms` }} />
          </span>
          <span className="num text-right text-slate">{r.value} {unit}</span>
        </li>
      ))}
    </ul>
  );
}
