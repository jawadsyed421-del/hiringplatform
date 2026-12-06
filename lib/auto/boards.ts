// Real jobs straight from companies' own career pages, through the free public job feeds that
// Greenhouse, Lever and Ashby publish for exactly this. Nothing about the candidate is sent: we download
// each company's open jobs and pick the relevant ones on our side.
import type { Posting } from "./adzuna";

export type Ats = "greenhouse" | "lever" | "ashby";
export type Board = { ats: Ats; slug: string };

/** Starter list, checked December 2026. Add more with JOB_BOARDS, e.g. "greenhouse:stripe,lever:spotify,ashby:openai". */
const STARTER = `greenhouse:airbnb greenhouse:stripe greenhouse:figma greenhouse:discord greenhouse:robinhood greenhouse:dropbox
greenhouse:pinterest greenhouse:coinbase greenhouse:databricks greenhouse:cloudflare greenhouse:gitlab greenhouse:duolingo
greenhouse:reddit greenhouse:instacart greenhouse:lyft greenhouse:twitch greenhouse:asana greenhouse:squarespace greenhouse:affirm
greenhouse:brex greenhouse:gusto greenhouse:elastic greenhouse:mongodb greenhouse:datadog greenhouse:okta greenhouse:toast
greenhouse:samsara greenhouse:roblox greenhouse:anthropic greenhouse:doordashusa greenhouse:chime greenhouse:vercel greenhouse:carta
greenhouse:zscaler greenhouse:nuro greenhouse:waymo lever:palantir lever:spotify lever:zoox lever:matchgroup lever:outreach
ashby:openai ashby:notion ashby:ramp ashby:linear ashby:supabase ashby:replit ashby:cohere ashby:elevenlabs ashby:posthog
ashby:vanta ashby:harvey`;

export function boardList(extra = process.env.JOB_BOARDS ?? ""): Board[] {
  const seen = new Set<string>();
  return `${STARTER} ${extra}`.split(/[\s,]+/).flatMap((s) => {
    const [ats, slug] = s.trim().toLowerCase().split(":");
    if (!slug || !/^[a-z0-9-]+$/.test(slug) || !["greenhouse", "lever", "ashby"].includes(ats!) || seen.has(s)) return [];
    seen.add(s);
    return [{ ats: ats as Ats, slug }];
  });
}

/** A job as listed, before its full description is fetched (Greenhouse lists leave it out). */
export type Listed = Posting & { ats: Ats; board: string; ref: string; remote: boolean };

const plain = (s: string) => s
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
  .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, "\n").replace(/<[^>]*>/g, "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
const day = (s?: string | number | null) => (s ? new Date(s).toISOString().slice(0, 10) : null);
/** Lever and Ashby feeds do not include the company name, so it comes from the board name. */
const NAMES: Record<string, string> = { openai: "OpenAI", doordashusa: "DoorDash", posthog: "PostHog", elevenlabs: "ElevenLabs", gitlab: "GitLab",
  mongodb: "MongoDB", matchgroup: "Match Group", supabase: "Supabase", cohere: "Cohere" };
const pretty = (slug: string) => NAMES[slug] ?? slug.replace(/(^|-)(\w)/g, (_, d, c: string) => (d ? " " : "") + c.toUpperCase());
const isRemote = (...s: (string | null | undefined)[]) => /remote/i.test(s.filter(Boolean).join(" "));
const kind = (s?: string | null) => (!s ? null : /full/i.test(s) ? "Full time" : /part/i.test(s) ? "Part time" : /intern/i.test(s) ? "Internship" : /contract|temp/i.test(s) ? "Contract" : null);
const MAX_TEXT = 12_000;

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export function fromGreenhouse(slug: string, j: Any): Listed | null {
  if (!j?.title || !j?.absolute_url) return null;
  const location = String(j.location?.name ?? "");
  return { ats: "greenhouse", board: slug, ref: String(j.id), title: String(j.title).slice(0, 200), employer: String(j.company_name || pretty(slug)).slice(0, 200),
    location, description: j.content ? plain(String(j.content)).slice(0, MAX_TEXT) : "", url: String(j.absolute_url),
    posted: day(j.first_published ?? j.updated_at), pay: null, type: null, remote: isRemote(location, j.title) };
}

export function fromLever(slug: string, j: Any): Listed | null {
  if (!j?.text || !j?.hostedUrl) return null;
  const c = j.categories ?? {};
  const location = String(c.location ?? (c.allLocations ?? []).join(", ") ?? "");
  const lists = (j.lists ?? []).map((l: Any) => `${l.text}\n${plain(String(l.content ?? ""))}`).join("\n");
  const pay = j.salaryRange?.min ? `${Math.round(j.salaryRange.min / 1000)}k to ${Math.round((j.salaryRange.max ?? j.salaryRange.min) / 1000)}k` : null;
  return { ats: "lever", board: slug, ref: String(j.id), title: String(j.text).slice(0, 200), employer: pretty(slug), location,
    description: [j.descriptionPlain, lists, j.additionalPlain].filter(Boolean).join("\n").slice(0, MAX_TEXT), url: String(j.hostedUrl),
    posted: day(j.createdAt), pay, type: kind(c.commitment), remote: j.workplaceType === "remote" || isRemote(location, j.text) };
}

export function fromAshby(slug: string, j: Any): Listed | null {
  if (!j?.title || !j?.jobUrl || j.isListed === false) return null;
  const location = [j.location, ...(j.secondaryLocations ?? []).map((l: Any) => l.location)].filter(Boolean).join(", ");
  return { ats: "ashby", board: slug, ref: String(j.id), title: String(j.title).slice(0, 200), employer: pretty(slug), location,
    description: String(j.descriptionPlain ?? plain(String(j.descriptionHtml ?? ""))).slice(0, MAX_TEXT), url: String(j.jobUrl),
    posted: day(j.publishedAt), pay: j.compensation?.compensationTierSummary ?? null, type: kind(j.employmentType),
    remote: j.isRemote === true || j.workplaceType === "Remote" || isRemote(location, j.title) };
}

const FEED: Record<Ats, (slug: string) => string> = {
  greenhouse: (s) => `https://boards-api.greenhouse.io/v1/boards/${s}/jobs`,
  lever: (s) => `https://api.lever.co/v0/postings/${s}?mode=json`,
  ashby: (s) => `https://api.ashbyhq.com/posting-api/job-board/${s}?includeCompensation=true`,
};

async function get(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

async function readBoard(b: Board): Promise<Listed[]> {
  const data = (await get(FEED[b.ats](b.slug))) as Any;
  const rows: Any[] = b.ats === "lever" ? (Array.isArray(data) ? data : []) : data?.jobs ?? [];
  const map = b.ats === "greenhouse" ? fromGreenhouse : b.ats === "lever" ? fromLever : fromAshby;
  return rows.map((r) => map(b.slug, r)).filter((p): p is Listed => p !== null);
}

/** Every listed job across all boards. Kept for 6 hours, so many candidates share one download. */
const cache = globalThis as unknown as { benchBoards?: { at: number; key: string; jobs: Listed[] } };
export async function allListed(boards = boardList()): Promise<{ jobs: Listed[]; failed: number }> {
  const key = boards.map((b) => `${b.ats}:${b.slug}`).join(",");
  const hit = cache.benchBoards;
  if (hit && hit.key === key && Date.now() - hit.at < 6 * 3_600_000) return { jobs: hit.jobs, failed: 0 };
  const jobs: Listed[] = [];
  let failed = 0;
  for (let i = 0; i < boards.length; i += 8) { // 8 companies at a time, to be polite
    const parts = await Promise.allSettled(boards.slice(i, i + 8).map(readBoard));
    for (const p of parts) { if (p.status === "fulfilled") jobs.push(...p.value); else failed += 1; }
  }
  if (jobs.length) cache.benchBoards = { at: Date.now(), key, jobs };
  return { jobs, failed };
}

const STOP = new Set("and or the of for with in at to a an sr jr senior junior lead principal staff ii iii iv i manager associate".split(" "));
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9+#.]+/).filter((w) => w.length > 1 && !STOP.has(w));

export type Wanted = { titles: string[]; skills: string[]; city?: string | null; region?: string | null; remoteOnly: boolean; country?: "us" | "ca" | null };

/** Words that appear in almost every job title. On their own they say nothing about the kind of work. */
const COMMON = new Set("developer engineer engineering software manager analyst specialist consultant associate coordinator officer administrator architect director head intern representative assistant".split(" "));
/** A job title that is about a different kind of work, even if it shares a word (e.g. "Developer Advocate"). */
const OTHER_WORK = /\b(advocate|advocacy|relations|marketing|sales|account executive|recruit\w*|designer|product manager|program manager|evangelist|community|partnerships?|legal|counsel|finance|accountant|payroll|people partner)\b/i;

/** How well a listed job fits what the candidate is looking for. 0 means skip it. Worked out in code, no AI. */
export function relevance(j: Listed, w: Wanted): number {
  const title = j.title.toLowerCase();
  const tWords = new Set(words(j.title));
  const mine = w.titles.join(" ").toLowerCase();
  let specific = 0; // title words that say what the work is (Java, data, backend...)
  let score = 0;
  for (const t of w.titles) {
    if (t && words(t).some((x) => !COMMON.has(x)) && title.includes(t.toLowerCase())) score += 6;
    for (const x of new Set(words(t))) {
      if (!tWords.has(x)) continue;
      if (COMMON.has(x)) score += 1; else { score += 4; specific += 1; }
    }
  }
  for (const s of w.skills) if (s.length > 1 && tWords.has(s.toLowerCase())) { score += 3; specific += 1; }
  // Skills named in the ad itself count a little (Lever and Ashby lists include the ad; Greenhouse lists do not).
  if (j.description) score += Math.min(4, w.skills.filter((s) => s.length > 2 && new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(j.description)).length);
  if (specific === 0) return 0; // shares only common words like "developer" with what they do
  const otherWork = title.match(OTHER_WORK)?.[0];
  if (otherWork && !mine.includes(otherWork.toLowerCase())) return 0;
  if (score < 3) return 0; // the title has little to do with what they do
  const place = j.location.toLowerCase();
  // Location is a rule, not a preference: remote-only people see remote jobs; nobody sees jobs in another country.
  if (w.remoteOnly && !j.remote) return 0;
  const home = homeCountry(w.region) ?? w.country ?? null;
  const there = jobCountries(j.location);
  if (home && there.size > 0 && !there.has(home)) return 0;
  // A named place we cannot place in their country (e.g. "Romania") is skipped; plain "Remote" or "Global" is kept.
  if (home && there.size === 0 && j.location.replace(/remote|anywhere|global|worldwide|distributed|hybrid|flexible|multiple locations?|[\s,;:()/–-]+/gi, "").length > 0) return 0;
  if (w.remoteOnly) score += 3;
  else if (w.city && place.includes(w.city.toLowerCase())) score += 3;
  else if (w.region && new RegExp(`\\b${w.region.toLowerCase()}\\b`).test(place)) score += 2;
  else if (j.remote) score += 1;
  return score;
}

const US_CODES = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" ");
const US_NAMES = ["alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut", "delaware", "florida", "georgia", "hawaii",
  "idaho", "illinois", "indiana", "iowa", "kansas", "kentucky", "louisiana", "maine", "maryland", "massachusetts", "michigan", "minnesota",
  "mississippi", "missouri", "montana", "nebraska", "nevada", "new hampshire", "new jersey", "new mexico", "new york", "north carolina",
  "north dakota", "ohio", "oklahoma", "oregon", "pennsylvania", "rhode island", "south carolina", "south dakota", "tennessee", "texas", "utah",
  "vermont", "virginia", "washington", "west virginia", "wisconsin", "wyoming"];
const CA_CODES = "ON BC QC AB MB SK NS NB NL PE".split(" ");
const CA_NAMES = ["ontario", "british columbia", "quebec", "alberta", "manitoba", "saskatchewan", "nova scotia", "new brunswick"];

/** The candidate's country from their state or province, when we can tell. */
export function homeCountry(region?: string | null): "us" | "ca" | null {
  const r = (region ?? "").trim();
  if (!r) return null;
  if (US_CODES.includes(r.toUpperCase()) || US_NAMES.includes(r.toLowerCase())) return "us";
  if (CA_CODES.includes(r.toUpperCase()) || CA_NAMES.includes(r.toLowerCase())) return "ca";
  return null;
}

const US_PLACES = /\b(united states|usa|u\.s\.?|us|amer|americas|north america|sf|nyc|new york|san francisco|bay area|seattle|los angeles|boston|chicago|austin|denver|atlanta|miami|dallas|houston|washington,? d\.?c\.?|san mateo|palo alto|mountain view|sunnyvale|san jose|menlo park|redmond|portland|philadelphia|pittsburgh|phoenix|salt lake)\b/i;
const CA_PLACES = /\b(canada|toronto|vancouver|montreal|ottawa|calgary|waterloo|north america|americas|amer)\b/i;
const ELSEWHERE = /\b(india|bengaluru|bangalore|gurugram|gurgaon|hyderabad|pune|mumbai|delhi|noida|chennai|uk|united kingdom|england|london|ireland|dublin|germany|berlin|munich|france|paris|spain|madrid|barcelona|netherlands|amsterdam|poland|warsaw|portugal|lisbon|sweden|stockholm|denmark|copenhagen|switzerland|zurich|italy|singapore|japan|tokyo|korea|seoul|china|beijing|shanghai|hong kong|taiwan|australia|sydney|melbourne|new zealand|brazil|são paulo|sao paulo|mexico|argentina|colombia|israel|tel aviv|uae|dubai|emea|apac|latam|europe)\b/i;

/** Which countries a job's location names. Empty when it does not say (for example just "Remote"). */
export function jobCountries(location: string): Set<"us" | "ca" | "other"> {
  const out = new Set<"us" | "ca" | "other">();
  const codes = [...location.matchAll(/(?:,|-|\(|^)\s*([A-Z]{2})\b/g)].map((m) => m[1]!);
  if (US_PLACES.test(location) || codes.some((c) => US_CODES.includes(c)) || US_NAMES.some((n) => location.toLowerCase().includes(n))) out.add("us");
  if (CA_PLACES.test(location) || codes.some((c) => CA_CODES.includes(c))) out.add("ca");
  if (ELSEWHERE.test(location)) out.add("other");
  return out;
}

/** Greenhouse lists leave out the description; fetch it only for the jobs we keep. */
export async function withDescription(j: Listed): Promise<Posting> {
  if (j.description || j.ats !== "greenhouse") return j;
  try {
    const full = (await get(`https://boards-api.greenhouse.io/v1/boards/${j.board}/jobs/${j.ref}`)) as Any;
    return { ...j, description: plain(String(full?.content ?? "")).slice(0, MAX_TEXT) };
  } catch {
    return j;
  }
}

export const ATS_NAME: Record<Ats, string> = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby" };

/** The best `count` jobs for this candidate from all company boards, with descriptions. */
export async function searchBoards(w: Wanted, count = 40): Promise<{ jobs: (Posting & { source: string })[]; failed: number }> {
  const { jobs, failed } = await allListed();
  const seen = new Set<string>();
  const best = jobs.map((j) => ({ j, s: relevance(j, w) })).filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || (b.j.posted ?? "").localeCompare(a.j.posted ?? ""))
    .filter(({ j }) => { // the same job is often posted once per office
      const key = `${j.title}|${j.employer}|${j.location}`.toLowerCase();
      return !seen.has(key) && Boolean(seen.add(key));
    }).slice(0, count);
  const out: (Posting & { source: string })[] = [];
  for (let i = 0; i < best.length; i += 8) {
    const part = await Promise.all(best.slice(i, i + 8).map(({ j }) => withDescription(j)));
    out.push(...part.map((p, k) => ({ ...p, source: ATS_NAME[best[i + k]!.j.ats] })));
  }
  return { jobs: out, failed };
}
