// Works out what a company's email means. Plain rules, run on our server: no email text is sent to any AI service.
export type Reply = "offer" | "rejected" | "interview" | "received";

const OFFER = /\b(offer letter|pleased to (extend|offer)|(like|happy|excited) to (extend|offer) you|job offer|offer of employment|formal offer)\b/;
const REJECTED = /(unfortunately|regret to inform|not (to )?(be )?mov(e|ing) forward|(will|won't|will not|decided not to) (be )?mov(e|ing) forward|decided to (move|proceed|pursue|go) (forward )?with (other|another)|not been selected|were not selected|position has been filled|other candidates (whose|who)|no longer (being )?consider)/;
const INTERVIEW = /(invite you to (an? )?(interview|call|chat|conversation)|schedule (an? |your |a time for )?(interview|call|chat|phone screen)|phone screen|would (like|love) to (speak|talk|chat|set up (a|some) time) with you|your availability|calendly\.com|goodtime\.io|cal\.com\/|book a time|next round|technical interview|hiring manager (call|interview))/;
// "We will contact you if you are selected for an interview" is not an invitation.
const MAYBE = /(if (you are|you're|your (profile|application|background|experience) is) (selected|shortlisted|a (good )?(fit|match))|should (we|your) .{0,40}(move forward|be a (good )?fit)|we will (be in touch|contact you|reach out) if|if there is a (fit|match))/;
const RECEIVED = /(thank(s| you) for (applying|your application|your interest)|(we('ve| have)|has been) received your application|application (has been |was )?(received|submitted)|we received your application)/;

export function sortReply(subject: string, text: string): Reply | null {
  const s = `${subject}\n${text}`.toLowerCase().replace(/[’‘]/g, "'");
  if (OFFER.test(s)) return "offer";
  if (REJECTED.test(s)) return "rejected";
  if (INTERVIEW.test(s) && !(MAYBE.test(s) && RECEIVED.test(s))) return "interview";
  if (RECEIVED.test(s)) return "received";
  return null;
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Which company an email is from: its name in the sender or subject first, then in the text if only one company fits. */
export function whichEmployer(from: string, subject: string, text: string, employers: string[]): string | null {
  const has = (hay: string, name: string) => ` ${plain(hay)} `.includes(` ${plain(name)} `) || plain(hay).replace(/ /g, "").includes(plain(name).replace(/ /g, ""));
  const named = (hay: string) => employers.filter((e) => plain(e).length >= 2 && has(hay, e));
  const head = named(`${from} ${subject}`);
  if (head.length === 1) return head[0]!;
  const body = named(text);
  return body.length === 1 ? body[0]! : null;
}

const RANK: Record<string, number> = { applied: 0, screening: 1, interview: 2, offer: 3, rejected: 2.5, withdrawn: 4 };

/** The application's new status after this reply, or null when it should stay as it is (never steps backwards). */
export function nextStatus(current: string, reply: Reply): string | null {
  if (reply === "received") return null;
  if (current === "withdrawn" || current === "offer") return null;
  if (reply === "rejected") return current === "rejected" ? null : "rejected";
  return RANK[reply]! > (RANK[current] ?? 0) ? reply : null;
}
