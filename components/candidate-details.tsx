import { panel } from "@/components/ui";
import { type Candidate, place, rate } from "@/lib/db/queries";

/** The read-only view of one candidate, shared by the candidate's own profile and the admin view. */
export function CandidateDetails({ c }: { c: Candidate }) {
  const facts = [["Email", c.email], ["Phone", c.phone], ["Location", place(c)], ["Work authorization", c.visa_status], ["Work preference", c.remote_preference],
    ["Willing to relocate", c.willing_to_relocate ? "Yes" : "No"], ["Expected pay", rate(c)], ["Notice period", c.notice_period]];
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_2fr]">
      <section className={`${panel} self-start p-6`}>
        <p className="text-section font-bold">{c.full_name}</p>
        <p className="text-slate">{c.title || "No title yet"}</p>
        <dl className="mt-5 space-y-3">
          {facts.map(([k, val]) => <div key={k}><dt className="text-meta text-slate">{k}</dt><dd className="break-words font-semibold">{val || "Not set"}</dd></div>)}
        </dl>
        {c.linkedin_url && <a href={c.linkedin_url} target="_blank" rel="noreferrer" className="mt-4 inline-block font-semibold underline">LinkedIn</a>}
      </section>
      <section className={`${panel} space-y-6 p-6 text-read`}>
        {c.profile.summary && <p>{c.profile.summary}</p>}
        <div>
          <h2 className="text-section font-bold">Skills</h2>
          <ul className="mt-3 flex flex-wrap gap-2">{c.profile.skills.map((s) => <li key={s.name} className="rounded-full bg-mint px-3 py-1 text-body font-semibold">{s.name}{s.years ? ` (${s.years} yr)` : ""}</li>)}</ul>
        </div>
        <div>
          <h2 className="text-section font-bold">Experience</h2>
          {c.profile.experience.length === 0 && <p className="text-slate">No experience yet.</p>}
          {c.profile.experience.map((e) => (
            <div key={e.id} className="mt-4">
              <h3 className="font-bold">{e.title}, {e.employer}</h3>
              <p className="num text-body text-slate">{e.dates}</p>
              <ul className="mt-2 list-disc pl-5">{e.bullets.map((b) => <li key={b.id}>{b.text}</li>)}</ul>
            </div>
          ))}
        </div>
        {[["Education", c.profile.education], ["Certifications", c.profile.certifications]].map(([h, list]) => (list as string[]).length > 0 && (
          <div key={h as string}><h2 className="text-section font-bold">{h}</h2><ul className="mt-2 list-disc pl-5">{(list as string[]).map((e) => <li key={e}>{e}</li>)}</ul></div>
        ))}
      </section>
    </div>
  );
}
