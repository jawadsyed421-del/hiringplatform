"use client";
import { useActionState } from "react";
import { startPrep } from "@/app/prep-actions";
import { button, input, label, panel } from "@/components/ui";

export function StartPrep({ jobs, selected }: { jobs: { id: string; name: string }[]; selected?: string }) {
  const [state, run, busy] = useActionState(startPrep, null);
  return (
    <form action={run} className={`${panel} p-6`}>
      <h2 className="text-section font-bold">Start a practice interview</h2>
      <p className="mt-1 text-slate">8 questions: technical, about your projects, and behavioural. Answer by typing or speaking.</p>
      <label htmlFor="job" className={`${label} mt-5`}>Practise for</label>
      <select id="job" name="job" defaultValue={selected ?? ""} className={input}>
        <option value="">A general interview for my profile</option>
        {jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
      </select>
      {state?.error && <p role="alert" className="mt-4 rounded-control bg-brick/10 px-3 py-2 font-semibold text-brick">{state.error}</p>}
      <button className={`${button} mt-5`} disabled={busy}>{busy ? "Writing your questions" : "Start practice"}</button>
      {busy && <p role="status" className="mt-2 text-slate">This can take up to a minute.</p>}
    </form>
  );
}
