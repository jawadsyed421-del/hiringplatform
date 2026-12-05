"use client";
import { useActionState } from "react";
import { addJob } from "@/app/actions";
import { button, input, label, panel } from "@/components/ui";

export function AddJob() {
  const [state, action, busy] = useActionState(addJob, null);
  return (
    <form action={action} className={`${panel} max-w-2xl space-y-4 p-6`}>
      {[["title", "Job title"], ["employer", "Company"], ["location", "Location"], ["url", "Apply link"]].map(([n, l]) => (
        <div key={n}><label htmlFor={n} className={label}>{l}</label><input id={n} name={n} className={input} /></div>
      ))}
      <div><label htmlFor="description" className={label}>Job description</label><textarea id="description" name="description" rows={12} className={input} /></div>
      {state?.error && <p role="alert" className="text-brick">{state.error}</p>}
      <button className={button} disabled={busy}>{busy ? "Saving job" : "Save job"}</button>
    </form>
  );
}
