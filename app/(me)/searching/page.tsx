import { PageTitle } from "@/components/page-title";
import { SearchShow } from "@/components/search-show";
import { lastRun } from "@/lib/auto/find";
import { myRecord } from "@/lib/me";

export const metadata = { title: "Finding jobs for you" };

/** Shown right after the resume is saved. `since` makes sure an older, finished search is not shown as this one. */
export default async function Searching({ searchParams }: { searchParams: Promise<{ since?: string }> }) {
  const { c } = await myRecord();
  const since = Number((await searchParams).since) || 0;
  const run = await lastRun(c.id);
  const started = Boolean(run && Date.parse(run.updated_at) >= since - 2000);
  const p = run?.payload;
  return (
    <>
      <PageTitle title="Finding jobs for you" intro="We search, read every job ad, score it against your resume and tailor your resume for the best ones." />
      <SearchShow live={{ started, status: started ? run!.status : null, step: started ? p!.step : "", found: started ? p!.found : 0,
        matched: started ? p!.matched : 0, tailored: started ? p!.tailored : 0, error: p?.error }} />
    </>
  );
}
