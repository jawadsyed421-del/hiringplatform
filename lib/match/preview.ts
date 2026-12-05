// Matches what a job asks for against the candidate's own resume. Evidence is always quoted from the resume.
import type { Requirement, Status } from "./score";

export type Need = [label: string, must: boolean];
type Skill = { name: string; years: number | null };
type Work = { employer: string; title: string; bullets: { text: string }[] };

const related: Record<string, string[]> = {
  microservices: ["spring boot"], dbt: ["sql"], "api testing": ["playwright"], kubernetes: ["docker"], "rest": ["rest api", "api"],
  "machine learning": ["ml"], javascript: ["typescript"], postgres: ["postgresql"], sql: ["postgresql", "mysql", "sql server"],
};

/** "React.js", "react" and "ReactJS" compare equal. */
export const norm = (s: string) => s.toLowerCase().replace(/\.?js\b/g, "").replace(/[^a-z0-9+#]+/g, " ").trim();
const hasWord = (text: string, word: string) => word.length >= 2 && ` ${text} `.includes(` ${word} `);

export function requirements(skills: Skill[], needs: Need[], experience: Work[] = []): Requirement[] {
  const listed = skills.map((s) => ({ s, n: norm(s.name) }));
  const jobs = experience.map((e) => ({ e, text: norm(`${e.title} ${e.bullets.map((b) => b.text).join(" ")}`) }));
  return needs.map(([label, must]) => {
    const want = norm(label);
    const exact = listed.find((x) => x.n === want)?.s;
    if (exact) return { label, must, status: "proven" as Status, evidence: `${exact.name}${exact.years ? `, ${exact.years} years` : ""} in your resume` };
    const used = jobs.find((j) => hasWord(j.text, want));
    if (used) return { label, must, status: "proven" as Status, evidence: `Mentioned in your work at ${used.e.employer}` };
    const near = listed.find((x) => hasWord(x.n, want) || hasWord(want, x.n) || related[want]?.includes(x.n))?.s;
    if (near) return { label, must, status: "partial" as Status, evidence: `Close: ${near.name} in your resume` };
    return { label, must, status: "missing" as Status, evidence: null };
  });
}
