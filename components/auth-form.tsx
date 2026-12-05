"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/auth-actions";
import { button, input, label } from "@/components/ui";

type Field = { name: string; label: string; type?: string; autoComplete?: string; hint?: string };

export function AuthForm({ action, fields, submit, busyText }: {
  action: (s: FormState, f: FormData) => Promise<FormState>; fields: Field[]; submit: string; busyText: string;
}) {
  const [state, run, busy] = useActionState(action, null);
  return (
    <form action={run} className="space-y-4">
      {fields.map((f) => (
        <div key={f.name}>
          <label htmlFor={f.name} className={label}>{f.label}</label>
          <input id={f.name} name={f.name} type={f.type ?? "text"} autoComplete={f.autoComplete} required className={input}
            aria-describedby={f.hint ? `${f.name}-hint` : undefined} />
          {f.hint && <p id={`${f.name}-hint`} className="mt-1 text-meta text-slate">{f.hint}</p>}
        </div>
      ))}
      {state?.error && <p role="alert" className="rounded-control bg-brick/10 px-3 py-2 font-semibold text-brick">{state.error}</p>}
      <button className={`${button} w-full py-3`} disabled={busy}>{busy ? busyText : submit}</button>
    </form>
  );
}
