export type Status = "proven" | "partial" | "missing";
export type Requirement = { label: string; must: boolean; status: Status; evidence: string | null };

export const weight = (r: Pick<Requirement, "must">) => (r.must ? 2 : 1);
const credit: Record<Status, number> = { proven: 1, partial: 0.5, missing: 0 };

export function matchScore(reqs: Requirement[]): number {
  const total = reqs.reduce((n, r) => n + weight(r), 0);
  if (total === 0) return 0;
  return Math.round((100 * reqs.reduce((n, r) => n + weight(r) * credit[r.status], 0)) / total);
}
