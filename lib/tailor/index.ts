import { z } from "zod";
import type { Profile } from "../profile/schema";

const line = z.object({ text: z.string(), source_ids: z.array(z.string()) });
export const TailorOutput = z.object({
  summary: line,
  skills: z.array(z.string()),
  experience: z.array(z.object({ id: z.string(), bullets: z.array(line) })),
});
export type TailorOutput = z.infer<typeof TailorOutput>;

export type Bullet = { text: string; source_ids: string[] };
export type Resume = {
  name: string; email: string; phone: string; location: string; summary: Bullet; skills: string[];
  experience: { id: string; employer: string; title: string; dates: string; bullets: Bullet[] }[];
  education: string[]; certifications: string[];
  rejected: number;
};
export type Person = Pick<Resume, "name" | "email" | "phone" | "location">;

const BANNED = /spearhead|leverag|results.driven|dynamic\b|passionate|proven track record/i;
const words = (s: string) => s.toLowerCase().match(/[a-z0-9+#.]*[a-z0-9+#]/g) ?? [];
const numbers = (s: string) => (s.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]+$/, "").replaceAll(",", ""));
const corpus = (p: Profile) => [p.summary, ...p.skills.map((s) => s.name), ...p.certifications, ...p.education,
  ...p.experience.flatMap((e) => [e.employer, e.title, e.dates, ...e.bullets.map((b) => b.text)])].join(" \n ");

/** A rewritten line passes only if it adds no number, named thing or job keyword that the profile lacks. */
export function isFaithful(text: string, sources: string, profile: Profile, needs: string[]): boolean {
  if (BANNED.test(text)) return false;
  const known = new Set(words(corpus(profile)));
  const sourceNumbers = new Set(numbers(sources));
  if (numbers(text).some((n) => !sourceNumbers.has(n))) return false;
  // Capitalised words after the first word of a sentence, and anything like AWS or Node.js.
  const named = text.split(/(?<=[.!?])\s+/).flatMap((s) => s.split(/[\s,;:()\/-]+/).filter((w, i) => /[A-Z+#]/.test(i === 0 ? w.slice(1) : w)));
  if (named.some((w) => words(w).some((x) => !known.has(x)))) return false;
  const have = ` ${words(corpus(profile)).join(" ")} `;
  const out = ` ${words(text).join(" ")} `;
  return !needs.some((n) => { const k = ` ${words(n).join(" ")} `; return out.includes(k) && !have.includes(k); });
}

const originalBullets = (e: Profile["experience"][number]): Bullet[] => e.bullets.map((b) => ({ text: b.text, source_ids: [b.id] }));

/** Builds the resume from the profile; AI wording is used only where it passes the checks. */
export function buildResume(person: Person, profile: Profile, needs: string[], ai: TailorOutput | null): Resume {
  let rejected = 0;
  const wanted = needs.map((n) => n.toLowerCase());
  const relevance = (s: string) => wanted.filter((w) => s.toLowerCase().includes(w)).length;
  const own = new Map(profile.skills.map((s) => [s.name.toLowerCase(), s.name]));
  const aiOrder = (ai?.skills ?? []).flatMap((s) => own.get(s.toLowerCase()) ?? []);
  const rest = profile.skills.map((s) => s.name).sort((a, b) => relevance(b) - relevance(a));
  const allIds = new Map(profile.experience.flatMap((e) => e.bullets.map((b) => [b.id, b.text] as const)));

  const experience = profile.experience.map((e) => {
    const proposed = ai?.experience.find((x) => x.id === e.id)?.bullets;
    if (!proposed?.length) {
      return { ...e, bullets: originalBullets(e).sort((a, b) => relevance(b.text) - relevance(a.text)) };
    }
    const mine = new Set(e.bullets.map((b) => b.id));
    const used = new Set<string>();
    const bullets: Bullet[] = [];
    for (const b of proposed) {
      const ok = b.source_ids.length > 0 && b.source_ids.every((id) => mine.has(id)) &&
        isFaithful(b.text, b.source_ids.map((id) => allIds.get(id)).join(" "), profile, needs);
      if (!ok) { rejected++; continue; }
      b.source_ids.forEach((id) => used.add(id));
      bullets.push(b);
    }
    // Nothing from the profile is silently lost.
    bullets.push(...originalBullets(e).filter((b) => !used.has(b.source_ids[0]!)));
    return { ...e, bullets };
  });

  let summary: Bullet = { text: profile.summary, source_ids: ["summary"] };
  if (ai?.summary.text) {
    const s = ai.summary;
    const ok = s.source_ids.every((id) => id === "summary" || allIds.has(id)) && isFaithful(s.text, corpus(profile), profile, needs);
    if (ok) summary = s; else rejected++;
  }

  return {
    ...person, summary, skills: [...new Set([...aiOrder, ...rest])], experience,
    education: profile.education, certifications: profile.certifications, rejected,
  };
}
