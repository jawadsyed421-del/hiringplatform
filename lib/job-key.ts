// One job can sit at several addresses: the ad, its /apply page, or a company site that embeds Greenhouse with ?gh_jid=.
// This turns each address into the same short key so the helper finds the tailored resume.
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

export function jobKey(raw: string): string {
  let url: URL;
  try { url = new URL(raw); } catch { return raw.split(/[?#]/)[0]!; }
  const host = url.hostname.toLowerCase();
  const gh = url.searchParams.get("gh_jid") ?? (/greenhouse\.io$/.test(host) ? url.searchParams.get("token") : null);
  if (gh && /^\d+$/.test(gh)) return `greenhouse:${gh}`;
  if (/(^|\.)greenhouse\.io$/.test(host)) {
    const id = url.pathname.match(/\/jobs\/(\d+)/)?.[1];
    if (id) return `greenhouse:${id}`;
  }
  if (host === "jobs.lever.co" || host === "jobs.eu.lever.co") {
    const id = url.pathname.match(new RegExp(`^/[^/]+/(${UUID})`, "i"))?.[1];
    if (id) return `lever:${id.toLowerCase()}`;
  }
  if (host === "jobs.ashbyhq.com") {
    const id = url.pathname.match(new RegExp(`^/[^/]+/(${UUID})`, "i"))?.[1];
    if (id) return `ashby:${id.toLowerCase()}`;
  }
  return `${host}${url.pathname.replace(/\/+$/, "")}`;
}

/** Lever and Ashby show the job ad first; the form is one page further. Approve opens the form itself. */
export function formUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    const id = url.pathname.match(new RegExp(`^/[^/]+/${UUID}/?$`, "i"));
    if (id && (host === "jobs.lever.co" || host === "jobs.eu.lever.co")) url.pathname = url.pathname.replace(/\/?$/, "/apply");
    else if (id && host === "jobs.ashbyhq.com") url.pathname = url.pathname.replace(/\/?$/, "/application");
    return url.toString();
  } catch {
    return raw;
  }
}
