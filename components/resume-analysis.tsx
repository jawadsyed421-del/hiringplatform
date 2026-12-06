"use client";
// What the student sees while the AI reads the resume, and the summary of what it found.
import { useEffect, useState } from "react";
import { Bars, Icon, Steps, type Step } from "@/components/working";
import { panel } from "@/components/ui";

const READING: [string, string, string][] = [
  ["file", "Opening your resume", "Getting the text out of the file"],
  ["user", "Finding your contact details", "Name, phone, city, LinkedIn"],
  ["brief", "Reading your work history", "Each job, its dates and what you did there"],
  ["spark", "Picking out your skills", "Tools and languages, with years where the resume says so"],
  ["check", "Checking for anything unclear", "Fields we are not sure about get marked for you"],
];

/** The server does not report each step, so steps move on a timer; the last one waits until the reading is really done. */
export function ReadingShow({ fileName }: { fileName: string }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setAt((n) => Math.min(n + 1, READING.length - 1)), 6000);
    return () => clearInterval(t);
  }, []);
  const steps: Step[] = READING.map(([icon, title, detail], i) => ({ icon, title, detail, state: i < at ? "done" : i === at ? "now" : "later" }));
  return (
    <div className={`${panel} mx-auto grid max-w-4xl gap-8 p-8 md:grid-cols-[14rem_1fr]`} role="status" aria-live="polite">
      <div className="mx-auto w-48">
        <div className="relative aspect-[3/4] overflow-hidden rounded-control border border-rule bg-surface p-5 shadow-card">
          {[80, 55, 90, 70, 85, 40, 75, 60, 88, 50].map((w, i) => (
            <span key={i} className={`mb-2.5 block h-2 rounded-full ${i === 0 ? "bg-ink" : "bg-rule"}`} style={{ width: `${w}%` }} />
          ))}
          <span className="scan-line" aria-hidden />
        </div>
        <p className="mt-3 truncate text-center text-slate" title={fileName}>{fileName || "Your resume"}</p>
      </div>
      <div>
        <h2 className="text-section font-bold">The AI is reading your resume</h2>
        <p className="mb-5 text-slate">Usually under a minute. Nothing is invented: everything comes from your file.</p>
        <Steps steps={steps} />
      </div>
    </div>
  );
}

type Profile = { skills: { name: string; years: number | null }[]; experience: { bullets: unknown[] }[] };

/** The first thing shown after reading: what we found, as numbers and a chart. */
export function ProfileSummary({ profile, flags }: { profile: Profile; flags: number }) {
  const withYears = profile.skills.filter((s) => s.years).sort((a, b) => b.years! - a.years!).slice(0, 8);
  const tiles: [string, string, number | string][] = [
    ["brief", "Past jobs", profile.experience.length],
    ["spark", "Skills found", profile.skills.length],
    ["pen", "Achievements", profile.experience.reduce((n, e) => n + e.bullets.length, 0)],
    ["check", "Fields to check", flags],
  ];
  return (
    <section className={`${panel} rise mb-6 p-6`}>
      <h2 className="text-section font-bold">Your resume at a glance</h2>
      <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([icon, k, v]) => (
          <div key={k} className="rounded-control bg-paper p-4">
            <dt className="flex items-center gap-2 text-slate"><Icon name={icon} className="size-4" />{k}</dt>
            <dd className={`num mt-1 text-score font-extrabold ${k === "Fields to check" && Number(v) > 0 ? "text-marigold" : ""}`}>{v}</dd>
          </div>
        ))}
      </dl>
      {withYears.length > 0 ? (
        <div className="mt-6">
          <h3 className="mb-3 font-bold">Your strongest skills, by years of use</h3>
          <Bars rows={withYears.map((s) => ({ label: s.name, value: s.years! }))} unit="yr" />
        </div>
      ) : (
        <p className="mt-4 text-slate">Your resume does not give years for your skills, so jobs are matched on the skills themselves.</p>
      )}
    </section>
  );
}
