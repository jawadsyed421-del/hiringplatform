"use client";
import { useActionState, useRef, useState } from "react";
import { parseResume, saveProfile } from "@/app/actions";
import { ProfileSummary, ReadingShow } from "@/components/resume-analysis";
import { button, button2, input, label, panel } from "@/components/ui";

const visas = ["", "US Citizen", "GC", "GC EAD", "H-1B", "H-4 EAD", "L-2 EAD", "OPT", "CPT", "TN", "Canadian PR/Citizen", "Other"];

export function ResumeUpload({ email }: { email: string }) {
  const [result, parse, busy] = useActionState(parseResume, null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [over, setOver] = useState(false);
  const [dropError, setDropError] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const take = (f: File | undefined) => {
    setFileName(f?.name ?? "");
    setPreview(f?.name.toLowerCase().endsWith(".pdf") ? URL.createObjectURL(f) : null);
  };
  /** A dropped file goes into the same file field, then reading starts straight away. */
  const drop = (e: React.DragEvent) => {
    e.preventDefault(); setOver(false); setDropError("");
    const f = e.dataTransfer.files[0];
    if (!f || !/\.(pdf|docx)$/i.test(f.name)) { setDropError("Drop a PDF or Word (.docx) file."); return; }
    const t = new DataTransfer(); t.items.add(f);
    picker.current!.files = t.files;
    take(f);
    form.current!.requestSubmit();
  };
  const parsed = result && "profile" in result ? result : null;

  const field = (name: string, text: string, value = "", type = "text") => {
    const doubt = parsed?.flags.includes(name);
    return (
      <div key={name}>
        <label htmlFor={name} className={label}>{text}{doubt && <span className="ml-2 rounded-full bg-marigold/15 px-2 py-0.5 text-meta text-marigold">Check this</span>}</label>
        <input id={name} name={name} type={type} defaultValue={value} required={name === "name"} step="any" min={type === "number" ? 0 : undefined}
          className={`${input} ${doubt ? "!border-marigold" : ""}`} />
      </div>
    );
  };
  const choose = (name: string, text: string, options: string[], labels?: string[]) => (
    <div><label htmlFor={name} className={label}>{text}</label>
      <select id={name} name={name} className={input}>{options.map((o, i) => <option key={o} value={o}>{labels?.[i] ?? (o || "Choose")}</option>)}</select></div>
  );

  if (!parsed) {
    return (
      <>
      {busy && <ReadingShow fileName={fileName} />}
      <form ref={form} action={parse} hidden={busy} className={`${panel} mx-auto max-w-2xl p-8`}>
        <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
          className={`block cursor-pointer rounded-panel border-2 border-dashed p-10 text-center transition-colors ${over ? "border-signal bg-mint" : "border-glow bg-mint/40 hover:bg-mint/70"}`}>
          <span className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-brand text-2xl font-bold" aria-hidden>+</span>
          <span className="block text-section font-bold">{over ? "Drop it here" : fileName || "Drag your resume here"}</span>
          <span className="mt-1 block text-slate">{fileName && !over ? "PDF or Word (.docx), up to 5 MB" : "or click to choose a file. PDF or Word (.docx), up to 5 MB"}</span>
          <input ref={picker} type="file" name="resume" accept=".pdf,.docx" required className="sr-only" onChange={(e) => take(e.target.files?.[0])} />
        </label>
        {dropError && <p role="alert" className="mt-4 rounded-control bg-brick/10 px-3 py-2 font-semibold text-brick">{dropError}</p>}
        {result && "error" in result && <p role="alert" className="mt-4 rounded-control bg-brick/10 px-3 py-2 font-semibold text-brick">{result.error}</p>}
        <button className={`${button} mt-6 w-full py-3`} disabled={busy}>{busy ? "Reading your resume" : "Read my resume"}</button>
      </form>
      </>
    );
  }
  const p = parsed.profile;
  return (
    <>
    <ProfileSummary profile={p} flags={parsed.flags.length} />
    <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
      <form action={saveProfile} className={`${panel} space-y-6 p-6`}>
        <input type="hidden" name="profile" value={JSON.stringify(p)} />
        <input type="hidden" name="file" value={parsed.file} />
        {parsed.flags.length > 0 && <p className="rounded-control bg-marigold/10 px-3 py-2">We marked {parsed.flags.length} field{parsed.flags.length > 1 ? "s" : ""} to check. Fix anything that looks wrong before saving.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("name", "Full name", parsed.fields.name)}{field("title", "Current or target title", parsed.fields.title)}
          <div><label className={label} htmlFor="acct-email">Email</label><input id="acct-email" readOnly value={email} className={`${input} bg-paper text-slate`} /></div>
          {field("phone", "Phone", parsed.fields.phone)}
          {field("location", "City, state or province", parsed.fields.location)}{field("linkedin", "LinkedIn link", parsed.fields.linkedin)}
          {choose("visa", "Work authorization", visas)}{choose("remote", "Work preference", ["", "Any", "Remote", "Hybrid", "Onsite"])}
          {choose("relocate", "Willing to relocate", ["no", "yes"], ["No", "Yes"])}{field("notice", "Notice period")}
          {field("rate", "Expected pay", "", "number")}
          <div className="grid grid-cols-2 gap-2">{choose("rate_period", "Per", ["annual", "hourly"], ["Year", "Hour"])}{choose("rate_currency", "Currency", ["USD", "CAD"])}</div>
        </div>
        <section className={parsed.flags.includes("experience") ? "rounded-control border-l-4 border-marigold pl-4" : ""}>
          <h2 className="text-section font-bold">Experience we found</h2>
          {p.experience.length === 0 && <p className="text-slate">No jobs found. You can still save and add more later by uploading again.</p>}
          {p.experience.map((e) => (
            <div key={e.id} className="mt-4">
              <p className="font-bold">{e.title}, {e.employer}</p><p className="num text-slate">{e.dates}</p>
              <ul className="mt-1 list-disc pl-5">{e.bullets.map((b) => <li key={b.id}>{b.text}</li>)}</ul>
            </div>
          ))}
          <h2 className="mt-6 text-section font-bold">Skills</h2>
          <ul className="mt-2 flex flex-wrap gap-2">{p.skills.map((s) => <li key={s.name} className="rounded-full bg-mint px-3 py-1 font-semibold">{s.name}{s.years ? ` (${s.years} yr)` : ""}</li>)}</ul>
        </section>
        <div className="flex flex-wrap gap-3">
          <button className={button}>Save my profile</button>
          <a href="/onboarding" className={button2}>Upload a different file</a>
        </div>
      </form>
      <div className={`${panel} p-6`}>
        <h2 className="mb-3 text-section font-bold">Your original resume</h2>
        {preview ? <iframe title="Your original resume" src={preview} className="h-[75vh] w-full rounded-control" />
          : <pre className="max-h-[75vh] overflow-auto whitespace-pre-wrap font-sans">{parsed.text}</pre>}
      </div>
    </div>
    </>
  );
}
