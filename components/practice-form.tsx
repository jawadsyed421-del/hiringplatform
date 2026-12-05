"use client";
import { useState } from "react";
import { button, input, panel } from "@/components/ui";

const text = [["first_name", "First name"], ["last_name", "Last name"], ["email", "Email"], ["phone", "Phone"], ["linkedin", "LinkedIn profile"],
  ["city", "City"], ["state", "State or province"], ["years", "Years of Java experience"], ["notice", "Notice period"], ["why", "Why do you want this job?"]];
const yesNo = [["authorized", "Are you legally authorized to work in the United States?"], ["sponsor", "Will you now or in the future need visa sponsorship?"],
  ["relocate", "Are you willing to relocate?"], ["veteran", "Veteran status"]];

export function PracticeForm() {
  const [sent, setSent] = useState(false);
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-page font-bold">Practice application: Java developer</h1>
      <p className="mb-4 text-slate">A made-up form for showing autofill. Nothing is sent anywhere.</p>
      <form className={`${panel} space-y-3 p-4`} onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
        {text.map(([n, l]) => <label key={n} className="block">{l}<input name={n} className={input} /></label>)}
        {yesNo.map(([n, l]) => (
          <label key={n} className="block">{l}
            <select name={n} className={input}><option value="">Choose</option><option>Yes</option><option>No</option></select>
          </label>
        ))}
        <label className="block">Resume<input type="file" name="resume" className="block" /></label>
        <button className={button}>Submit application</button>
        {sent && <p role="status" className="text-signal">You clicked Submit. This practice form sends nothing.</p>}
      </form>
    </main>
  );
}
