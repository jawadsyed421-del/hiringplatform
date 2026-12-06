"use client";
// The live job search, step by step, with counts. Moves on to the job list by itself when it is done.
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon, Steps, type Step } from "@/components/working";
import { panel } from "@/components/ui";

type Live = { started: boolean; status: "running" | "done" | "failed" | null; step: string; found: number; matched: number; tailored: number; error?: string };

const ORDER = ["Searching for jobs", "Reading what each job asks for", "Scoring jobs against your resume", "Tailoring"];

export function SearchShow({ live }: { live: Live }) {
  const router = useRouter();
  const done = live.started && live.status === "done";
  useEffect(() => {
    if (done) { const t = setTimeout(() => router.push("/jobs?fresh=1"), 2500); return () => clearTimeout(t); }
    if (live.status === "failed") return;
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [done, live.status, router]);

  const at = !live.started ? -1 : done ? 99 : Math.max(0, ORDER.findIndex((s) => live.step.startsWith(s)));
  const state = (i: number): Step["state"] => (i < at ? "done" : i === at ? "now" : "later");
  // The first step covers both looking and picking, so it is shown as two.
  const steps: Step[] = [
    { icon: "globe", title: "Looking through company career pages", detail: "About 50 companies on Greenhouse, Lever and Ashby. Nothing about you is sent to them.", state: at < 0 ? "now" : state(0) },
    { icon: "filter", title: "Keeping jobs that fit you", detail: at > 0 ? `${live.found} jobs fit your title, skills and location` : "Your title, skills and location", state: at <= 0 ? "later" : "done" },
    { icon: "read", title: "Reading what each job asks for", detail: "The AI lists each job's must-haves", state: state(1) },
    { icon: "chart", title: "Scoring each job against your resume", detail: at > 2 ? `${live.matched} jobs are a good match` : "Proven, partly shown, or missing for each must-have", state: state(2) },
    { icon: "pen", title: "Tailoring your resume for your best matches", detail: at > 3 ? `${live.tailored} tailored resumes ready` : "Rewording your own lines for each job, never inventing", state: state(3) },
  ];
  const counts: [string, number][] = [["Jobs found", live.found], ["Good matches", live.matched], ["Resumes tailored", live.tailored]];
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]" aria-live="polite">
      <section className={`${panel} p-6`}>
        <h2 className="mb-1 text-section font-bold">{done ? "All done. Opening your jobs" : live.status === "failed" ? "The search stopped" : "Finding jobs for you"}</h2>
        <p className="mb-5 text-slate">{live.status === "failed" ? live.error : done ? "Taking you to your list." : "This takes 2 to 3 minutes. You can leave this page; the search keeps going."}</p>
        <Steps steps={steps} />
      </section>
      <aside className="grid content-start gap-3">
        {counts.map(([k, n]) => (
          <div key={k} className={`${panel} p-5`}>
            <p className="text-slate">{k}</p>
            <p className="num text-page font-extrabold">{n}</p>
          </div>
        ))}
        {done && <a href="/jobs?fresh=1" className="flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 font-semibold text-white"><Icon name="check" />See my jobs</a>}
      </aside>
    </div>
  );
}
