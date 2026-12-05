import { z } from "zod";

const text = z.string().nullish().transform((v) => v?.trim() ?? "");

export const Profile = z.object({
  summary: text,
  skills: z.array(z.object({ name: z.string(), years: z.number().nullish().transform((v) => v ?? null) })),
  experience: z.array(z.object({
    id: z.string(), employer: text, title: text, dates: text,
    bullets: z.array(z.object({ id: z.string(), text: z.string() })),
  })),
  education: z.array(z.string()).default([]),
  certifications: z.array(z.string()).default([]),
});
export type Profile = z.infer<typeof Profile>;

/** What the AI returns for a resume. IDs are assigned by code, never by the AI. */
export const ParsedResume = z.object({
  name: text, title: text, email: text, phone: text, location: text, linkedin: text, summary: text,
  skills: z.array(z.object({ name: z.string(), years: z.number().nullish() })),
  experience: z.array(z.object({ employer: text, title: text, dates: text, bullets: z.array(z.string()) })),
  education: z.array(z.string()).default([]),
  certifications: z.array(z.string()).default([]),
  low_confidence: z.array(z.string()).default([]),
});
export type ParsedResume = z.infer<typeof ParsedResume>;

export function toProfile(p: ParsedResume): Profile {
  return Profile.parse({
    summary: p.summary,
    skills: p.skills,
    experience: p.experience.map((e, i) => ({
      id: `e${i + 1}`, employer: e.employer, title: e.title, dates: e.dates,
      bullets: e.bullets.map((b, k) => ({ id: `e${i + 1}-b${k + 1}`, text: b })),
    })),
    education: p.education,
    certifications: p.certifications,
  });
}

/** Fields the recruiter should check: the AI's own doubts plus values not found in the resume text. */
export function doubtfulFields(p: ParsedResume, source: string): string[] {
  const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const hay = flat(source);
  const flags = new Set(p.low_confidence);
  for (const k of ["name", "title", "email", "phone"] as const) if (!p[k] || !hay.includes(flat(p[k]))) flags.add(k);
  if (p.experience.some((e) => !hay.includes(flat(e.employer)))) flags.add("experience");
  return [...flags];
}
