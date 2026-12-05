import { expect, it } from "vitest";
import { buildReport, keepTruthful, type Feedback } from "@/lib/prep";
import type { Profile } from "@/lib/profile/schema";

const profile: Profile = { summary: "Developer", skills: [{ name: "React", years: 4 }], experience: [], education: [], certifications: [] };
const f = (better: string): Feedback => ({ score: 4, strengths: [], gaps: [], better_answer: better });

it("keeps a model answer that only uses the candidate's own numbers", () => {
  expect(keepTruthful(f("I used React for 4 years and cut load time by 30%."), profile, "about 30% faster").better_answer).toContain("4 years");
});
it("treats 40,000 and 40k as the same number", () => {
  expect(keepTruthful(f("My services handled 40,000 payments a day."), profile, "about 40k a day").better_answer).toContain("40,000");
});
it("replaces a model answer that invents a number", () => {
  expect(keepTruthful(f("I led a team of 12 engineers."), profile, "I led a team").better_answer).not.toContain("12");
});
it("averages per topic in code, weakest first", () => {
  const qs = [{ question: "a?????", kind: "technical", topic: "React" }, { question: "b?????", kind: "technical", topic: "React" }, { question: "c?????", kind: "behavioural", topic: "Teamwork" }] as const;
  const r = buildReport([...qs], [
    { index: 0, answer: "", feedback: { ...f(""), score: 5 } }, { index: 1, answer: "", feedback: { ...f(""), score: 4 } }, { index: 2, answer: "", feedback: { ...f(""), score: 2 } },
  ]);
  expect(r.average).toBe(3.7);
  expect(r.topics).toEqual([{ topic: "Teamwork", count: 1, average: 2 }, { topic: "React", count: 2, average: 4.5 }]);
});
