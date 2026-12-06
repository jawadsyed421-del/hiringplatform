"use client";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { searchAgain } from "@/app/actions";
import { button2, panel } from "@/components/ui";
import type { Run } from "@/lib/auto/find";

/** Shows what the automatic search is doing, and refreshes the page until it finishes. */
export function FinderStatus({ run, ready }: { run: Run | null; ready: number }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const running = run?.status === "running";
  const waiting = running || !run; // also refresh while the first run is starting
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [waiting, router]);

  const p = run?.payload;
  return (
    <section className={`${panel} mb-8 flex flex-wrap items-center gap-4 p-5`} aria-live="polite">
      <span aria-hidden className={`size-3 shrink-0 rounded-full ${running ? "animate-pulse bg-brand" : run?.status === "failed" ? "bg-brick" : "bg-signal"}`} />
      <div className="min-w-0 flex-1">
        {!run && <><p className="font-bold">Starting your job search</p><p className="text-slate">This page updates by itself.</p></>}
        {running && <><p className="font-bold">{p!.step}</p><p className="text-slate">Working in the background. <a href="/searching" className="font-semibold text-ink underline">Watch it live</a></p></>}
        {run?.status === "done" && <>
          <p className="font-bold">{ready > 0 ? `${ready} job${ready === 1 ? "" : "s"} ready for you to approve` : "Search finished"}</p>
          <p className="text-slate">{p!.real ? `Found ${p!.found} new jobs, ${p!.matched} match your resume, tailored ${p!.tailored} resumes.` : `No new jobs fit your title right now, so we used the jobs already here: ${p!.matched} match your resume, tailored ${p!.tailored} resumes.`}
            {(p!.more ?? 0) > 0 && ` ${p!.more} more job${p!.more === 1 ? " is" : "s are"} still being read; they are added the next time you open this page.`}</p>
        </>}
        {run?.status === "failed" && <><p className="font-bold text-brick">The search stopped</p><p className="text-slate">{p!.error}</p></>}
      </div>
      {ready > 0 && !running && <a href="/applications" className="rounded-full bg-ink px-5 py-2.5 font-semibold text-white hover:bg-black">Review and approve</a>}
      {!waiting && <button type="button" className={button2} disabled={busy} onClick={() => start(async () => { const since = Date.now(); await searchAgain(); router.push(`/searching?since=${since}`); })}>{busy ? "Starting" : "Search again"}</button>}
    </section>
  );
}
