import { z } from "zod";
import type { Profile } from "./profile/schema";

export const Questions = z.object({
  tips: z.array(z.string().max(400)).max(8).default([]),
  questions: z.array(z.object({ question: z.string().min(5).max(400), kind: z.enum(["technical", "project", "behavioural"]), topic: z.string().max(40) })).min(3).max(10),
});
export type Question = z.infer<typeof Questions>["questions"][number];

export const Feedback = z.object({
  score: z.coerce.number().int().min(1).max(5),
  strengths: z.array(z.string().max(300)).max(3),
  gaps: z.array(z.string().max(300)).max(3),
  better_answer: z.string().max(2000),
});
export type Feedback = z.infer<typeof Feedback>;

/** Numbers as values, so "40,000", "40000" and "40k" are the same number. */
const numbers = (s: string) => [...s.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k\b|thousand\b)?/gi)]
  .map((m) => String(Number(m[1]!.replace(/,/g, "")) * (m[2] ? 1000 : 1)));

/** A model answer may only use numbers the candidate wrote, in their resume or in this answer. */
export function keepTruthful(f: Feedback, profile: Profile, answer: string): Feedback {
  const known = new Set(numbers(JSON.stringify(profile) + " " + answer));
  if (numbers(f.better_answer).every((n) => known.has(n))) return f;
  return { ...f, better_answer: "Use a real example from your own work here: what you did, how you did it and what changed because of it. Add a number only if you can back it up." };
}

export type Answer = { index: number; answer: string; feedback: Feedback };
export type Report = { average: number; topics: { topic: string; average: number; count: number }[] };

/** Averages are worked out in code, not by the AI. */
export function buildReport(questions: Question[], answers: Answer[]): Report {
  const round = (n: number) => Math.round(n * 10) / 10;
  const by = new Map<string, number[]>();
  for (const a of answers) {
    const topic = questions[a.index]?.topic ?? "Other";
    by.set(topic, [...(by.get(topic) ?? []), a.feedback.score]);
  }
  const all = answers.map((a) => a.feedback.score);
  return {
    average: all.length ? round(all.reduce((x, y) => x + y, 0) / all.length) : 0,
    topics: [...by].map(([topic, s]) => ({ topic, count: s.length, average: round(s.reduce((x, y) => x + y, 0) / s.length) })).sort((a, b) => a.average - b.average),
  };
}

/** The AI sometimes cites internal ids such as "(e1-b2)"; students should never see those. */
export const plainTip = (t: string) => t.replace(/\s*\(?\be\d+(?:-b\d+)?\b\)?(?=[\s.,;)]|$)/g, "").replace(/\s+([.,;])/g, "$1").trim();
