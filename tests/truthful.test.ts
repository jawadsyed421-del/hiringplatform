import { describe, expect, it } from "vitest";
import { extractJson } from "@/lib/ai";
import { Profile, ParsedResume, doubtfulFields, toProfile } from "@/lib/profile/schema";
import { buildResume, type TailorOutput } from "@/lib/tailor";

const profile = Profile.parse({
  summary: "Java developer.",
  skills: [{ name: "Java", years: 8 }, { name: "Kafka", years: 3 }],
  experience: [{ id: "e1", employer: "Placeholder Bank", title: "Developer", dates: "2021 to present",
    bullets: [{ id: "b1", text: "Built Java services that process 40,000 payments a day." }, { id: "b2", text: "Moved batch jobs to Kafka." }] }],
});
const person = { name: "Testy", email: "t@example.com", phone: "555", location: "Dallas" };
const ai = (text: string, ids = ["b1"]): TailorOutput => ({
  summary: { text: "Java developer.", source_ids: ["b1"] }, skills: ["Kubernetes", "Kafka", "Java"],
  experience: [{ id: "e1", bullets: [{ text, source_ids: ids }] }],
});
const first = (out: TailorOutput) => buildResume(person, profile, ["Kafka", "Kubernetes"], out).experience[0]!.bullets[0]!.text;

describe("no invented facts", () => {
  it("keeps honest rewording", () => {
    expect(first(ai("Wrote Java services handling 40,000 payments each day."))).toMatch(/^Wrote Java/);
  });
  it.each([
    ["a new number", "Wrote Java services handling 90,000 payments each day."],
    ["a new tool", "Ran Java services on Kubernetes for payments."],
    ["a new tool in lower case", "Ran Java services on kubernetes for payments."],
    ["a new employer", "Wrote Java services for payments at Google."],
    ["a stock phrase", "Spearheaded Java services for payments."],
  ])("rejects %s and keeps the original", (_, text) => {
    expect(first(ai(text))).not.toBe(text);
  });
  it("rejects a bullet with no real source", () => {
    expect(first(ai("Wrote Java services.", ["nope"]))).not.toBe("Wrote Java services.");
  });
  it("tailored skills are a subset of profile skills, every bullet has sources", () => {
    const r = buildResume(person, profile, ["Kubernetes"], ai("Wrote Java services."));
    expect(r.skills.every((s) => profile.skills.some((p) => p.name === s))).toBe(true);
    for (const b of r.experience.flatMap((e) => e.bullets)) expect(b.source_ids.length).toBeGreaterThan(0);
  });
});

describe("AI output checks", () => {
  it("strips reasoning text before reading JSON", () => {
    expect(extractJson('<think>{"no":1}</think>```json\n{"yes":1}\n```')).toEqual({ yes: 1 });
  });
  it("assigns stable bullet ids and flags values missing from the resume", () => {
    const p = ParsedResume.parse({ name: "Testy", email: "made@up.com", skills: [], experience: [{ employer: "Acme", bullets: ["x"] }] });
    expect(toProfile(p).experience[0]!.bullets[0]!.id).toBe("e1-b1");
    expect(doubtfulFields(p, "Testy worked at Acme")).toContain("email");
  });
});
