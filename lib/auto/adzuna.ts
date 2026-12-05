// Real job ads from Adzuna's public search API. Only search words are sent: never names, emails or resumes.
import { z } from "zod";

const Result = z.object({
  id: z.coerce.string(),
  title: z.string(),
  description: z.string().default(""),
  created: z.string().optional(),
  redirect_url: z.string().url(),
  company: z.object({ display_name: z.string().optional() }).optional(),
  location: z.object({ display_name: z.string().optional() }).optional(),
  salary_min: z.number().optional(),
  salary_max: z.number().optional(),
  contract_time: z.string().optional(),
});
const Reply = z.object({ results: z.array(z.unknown()) });

export type Posting = { title: string; employer: string; location: string; description: string; url: string; posted: string | null; pay: string | null; type: string | null };

export const adzunaReady = () => Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY);
const plain = (s: string) => s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

export function toPosting(raw: unknown): Posting | null {
  const r = Result.safeParse(raw);
  if (!r.success) return null;
  const j = r.data;
  const money = (n: number) => `${Math.round(n / 1000)}k`;
  return {
    title: plain(j.title).slice(0, 200), employer: plain(j.company?.display_name ?? "Company not named").slice(0, 200),
    location: plain(j.location?.display_name ?? ""), description: plain(j.description), url: j.redirect_url,
    posted: j.created?.slice(0, 10) ?? null,
    pay: j.salary_min ? (j.salary_max && j.salary_max !== j.salary_min ? `${money(j.salary_min)} to ${money(j.salary_max)}` : money(j.salary_min)) : null,
    type: j.contract_time === "full_time" ? "Full time" : j.contract_time === "part_time" ? "Part time" : null,
  };
}

export async function searchAdzuna(what: string, where: string, count = 30): Promise<Posting[]> {
  const country = (process.env.ADZUNA_COUNTRY || "us").toLowerCase().replace(/[^a-z]/g, "");
  const url = new URL(`https://api.adzuna.com/v1/api/jobs/${country}/search/1`);
  url.search = new URLSearchParams({
    app_id: process.env.ADZUNA_APP_ID!, app_key: process.env.ADZUNA_APP_KEY!, what: what.slice(0, 100), results_per_page: String(count),
    "content-type": "application/json", sort_by: "relevance", max_days_old: "30", ...(where ? { where: where.slice(0, 100) } : {}),
  }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { accept: "application/json" } });
  if (res.status === 401 || res.status === 403) throw new Error("Adzuna rejected the key. Check ADZUNA_APP_ID and ADZUNA_APP_KEY in .env.local.");
  if (!res.ok) throw new Error(`Adzuna search failed (${res.status}). Try again later.`);
  return Reply.parse(await res.json()).results.map(toPosting).filter((p): p is Posting => p !== null);
}
