import { describe, expect, it } from "vitest";
import { matchScore, type Requirement } from "@/lib/match/score";

const r = (must: boolean, status: Requirement["status"]): Requirement => ({ label: "x", must, status, evidence: null });

describe("matchScore", () => {
  it("weights must-haves double and gives half for partial", () => {
    expect(matchScore([r(true, "proven"), r(false, "missing")])).toBe(67);
    expect(matchScore([r(true, "partial")])).toBe(50);
    expect(matchScore([])).toBe(0);
  });
});
