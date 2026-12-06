// Looks in a student's connected Gmail for replies from companies they applied to, and updates each application.
import { q } from "../db/local";
import { accessToken, read, search, unseal } from "./gmail";
import { nextStatus, sortReply, whichEmployer, type Reply } from "./replies";

type App = { id: string; company_id: string; employer: string; title: string; status: string; applied_on: string };
const NOTE: Record<Reply, string> = {
  received: "Company confirmed they received your application",
  interview: "Invited to interview",
  offer: "Offer received",
  rejected: "Company decided not to move forward",
};

/** Due when never checked or last checked over 20 minutes ago. */
export async function repliesDue(userId: string): Promise<boolean> {
  const [r] = await q<{ due: boolean }>("select checked_at is null or checked_at < now() - interval '20 minutes' due from email_links where user_id=$1", [userId]);
  return Boolean(r?.due);
}

export async function checkReplies(userId: string): Promise<number> {
  const [link] = await q<{ token_enc: string; checked_at: string | null }>("select token_enc, checked_at from email_links where user_id=$1", [userId]);
  if (!link) return 0;
  await q("update email_links set checked_at=now() where user_id=$1", [userId]); // so two page loads do not both check
  const apps = await q<App>(
    `select a.id, a.company_id, j.employer, j.title, a.status::text status, to_char(a.applied_on,'YYYY-MM-DD') applied_on
     from applications a join candidates c on c.id=a.candidate_id join jobs j on j.id=a.job_id
     where c.user_id=$1 and a.applied_on > current_date - 120`, [userId]);
  if (!apps.length) return 0;

  const access = await accessToken(unseal(link.token_enc));
  const employers = [...new Set(apps.map((a) => a.employer))];
  const oldest = Math.min(...apps.map((a) => Date.parse(a.applied_on)));
  const since = Math.floor(Math.max(oldest, link.checked_at ? Date.parse(link.checked_at) - 86_400_000 : 0) / 1000);
  const names = employers.slice(0, 30).map((e) => `"${e.replace(/"/g, "")}"`).join(" OR ");
  const ids = await search(access, `after:${since} -in:sent -in:chats -in:spam -in:trash (${names})`);

  const mails = [];
  for (let i = 0; i < ids.length; i += 8) mails.push(...await Promise.all(ids.slice(i, i + 8).map((id) => read(access, id).catch(() => null))));
  let changed = 0;
  for (const m of mails.filter(Boolean).sort((a, b) => a!.date.getTime() - b!.date.getTime())) {
    const reply = sortReply(m!.subject, m!.text);
    const employer = reply && whichEmployer(m!.from, m!.subject, m!.text, employers);
    if (!reply || !employer) continue;
    // The newest application to that company sent before this email; the job title in the subject decides a tie.
    const options = apps.filter((a) => a.employer === employer && Date.parse(a.applied_on) <= m!.date.getTime() + 86_400_000);
    const app = options.find((a) => m!.subject.toLowerCase().includes(a.title.toLowerCase())) ?? options.sort((a, b) => b.applied_on.localeCompare(a.applied_on))[0];
    if (!app) continue;
    const next = nextStatus(app.status, reply);
    const [added] = await q<{ id: string }>(
      `insert into application_events (company_id, application_id, status, at, source, note, email_id)
       values ($1,$2,$3,$4,'email',$5,$6) on conflict do nothing returning id`,
      [app.company_id, app.id, next ?? app.status, m!.date.toISOString(), `${NOTE[reply]}: "${m!.subject.slice(0, 160)}"`, m!.id]);
    if (!added) continue; // seen before
    if (next) { await q("update applications set status=$2 where id=$1", [app.id, next]); app.status = next; }
    changed++;
  }
  return changed;
}

/** For the daily server job: every connected student, a few at a time. */
export async function checkEveryone(): Promise<number> {
  const users = await q<{ user_id: string }>("select user_id from email_links order by checked_at nulls first limit 200");
  let n = 0;
  for (const u of users) n += await checkReplies(u.user_id).catch(() => 0);
  return n;
}
