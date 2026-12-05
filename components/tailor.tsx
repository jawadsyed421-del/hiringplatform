"use client";
import { useState, useTransition } from "react";
import { markApplied, saveEdits, tailorResume } from "@/app/actions";
import { button, button2, input, panel } from "@/components/ui";
import type { Resume } from "@/lib/tailor";

type Props = { jobId: string; versionId: string | null; resume: Resume | null; originals: Record<string, string> };
const views = ["Original", "Tailored", "Side by side"] as const;

export function Tailor({ jobId, versionId, resume, originals }: Props) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [view, setView] = useState<(typeof views)[number]>("Side by side");

  const run = () => start(async () => {
    setError(""); setNote("");
    const r = await tailorResume(jobId);
    if (r.error) setError(r.error); else setNote("Resume tailored");
  });
  const save = (form: FormData) => start(async () => {
    const bullets = Object.fromEntries([...form.entries()].filter(([k]) => k.includes(":")).map(([k, v]) => [k, String(v)]));
    await saveEdits(versionId!, String(form.get("summary")), bullets);
    setNote("Edits saved");
  });

  const line = (name: string, text: string, ids: string[]) => {
    const was = ids.map((i) => originals[i]).filter(Boolean).join(" ");
    return (
      <div key={name} className={view === "Side by side" ? "grid grid-cols-2 gap-3" : ""}>
        {view !== "Tailored" && <p className="py-1 text-slate">{was}</p>}
        {/* Kept in the form (hidden) so saving never loses a line. */}
        <textarea name={name} defaultValue={text} rows={3} title={`From your resume: ${was}`} hidden={view === "Original"}
          className={`${input} resize-y ${was !== text ? "!border-brand bg-mint/30" : ""}`} />
      </div>
    );
  };

  return (
    <section className={`${panel} p-6`}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} onClick={run} disabled={busy}>{busy ? "Working" : "Tailor resume"}</button>
        {resume && views.map((v) => (
          <button type="button" key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`${button2} ${view === v ? "!border-ink !bg-ink !text-white" : ""}`}>{v}</button>
        ))}
      </div>
      {busy && <p role="status" className="mt-2 text-slate">Working. Tailoring can take a minute.</p>}
      {error && <p role="alert" className="mt-2 text-brick">{error}</p>}
      {note && !busy && <p role="status" className="mt-2 text-signal">{note}</p>}
      {!resume && !busy && <p className="mt-4">No tailored resume for this job yet. Click Tailor resume. The AI rewords only what is already in your resume.</p>}
      {resume && (
        <form key={versionId} action={save} className="mt-4 space-y-3 text-read">
          {resume.rejected > 0 && <p className="border-l-4 border-marigold pl-3">AI rewrites rejected: {resume.rejected}. They said something your resume does not, so the original wording was kept.</p>}
          <p className="text-section font-semibold">{resume.name}</p>
          {line("summary", resume.summary.text, ["summary"])}
          <p><span className="font-semibold">Skills: </span>{resume.skills.join(", ")}</p>
          {resume.experience.map((e) => (
            <div key={e.id} className="space-y-2">
              <p className="font-semibold">{e.title}, {e.employer} <span className="num font-normal text-slate">({e.dates})</span></p>
              {e.bullets.map((b, i) => line(`${e.id}:${i}`, b.text, b.source_ids))}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button className={button2} disabled={busy}>Save edits</button>
            <a className={button} href={`/api/resume/${versionId}?format=pdf`}>Download PDF</a>
            <a className={button2} href={`/api/resume/${versionId}?format=docx`}>Download DOCX</a>
            <button type="button" className={button2} onClick={() => start(() => markApplied(jobId, versionId))}>Log as applied</button>
          </div>
        </form>
      )}
    </section>
  );
}
