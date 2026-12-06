// Decides what each form question is, and answers only when the profile makes it certain.
export type FillData = {
  fullName: string; email: string; phone: string; linkedin: string; city: string; region: string; visa: string;
  relocate: boolean; rateAmount: number | null; ratePeriod: string | null; notice: string;
  skills: { name: string; years: number | null }[]; employer: string; jobTitle: string;
};

export type Key = "first_name" | "last_name" | "full_name" | "email" | "phone" | "linkedin" | "city" | "region" | "location"
  | "authorized" | "sponsorship" | "relocate" | "salary" | "start" | "years" | "employer" | "job_title" | "private";

const rules: [Key, RegExp][] = [
  // Diversity questions come first so they are never filled by another rule.
  ["private", /gender|\bsex\b|race|ethnic|hispanic|veteran|disabilit|date of birth|\bssn\b|social (security|insurance)|password/],
  ["sponsorship", /sponsor|requir\w*.*(work authori[sz]ation|visa)/],
  ["authorized", /(authori[sz]ed|eligible|legally).*work|work authori[sz]ation/],
  ["relocate", /relocat/],
  ["years", /years?.*experience|experience.*years?/],
  ["salary", /salary|compensation|expected (rate|pay)|desired (rate|pay)|hourly rate/],
  ["start", /start date|notice period|earliest.*start|available to start/],
  ["first_name", /first.?name|given.?name|\bfname\b/],
  ["last_name", /last.?name|family.?name|surname|\blname\b/],
  ["email", /e-?mail/],
  ["phone", /phone|mobile|telephone/],
  ["linkedin", /linkedin/],
  ["employer", /current (company|employer)|\borg\b/],
  ["job_title", /current (job )?title/],
  ["city", /\bcity\b/],
  ["region", /\b(state|province)\b/],
  ["location", /\blocation\b/],
  ["full_name", /full.?name|your name|legal name|\bname\b/],
];

export function classify(descriptor: string): Key | null {
  const d = descriptor.toLowerCase().replace(/[_\[\]]+/g, " ");
  if (/company name|school|referr|emergency|manager|reference/.test(d)) return null;
  return rules.find(([, re]) => re.test(d))?.[0] ?? null;
}

/** Returns null when unsure: the field stays empty and gets highlighted. */
export function answer(key: Key, question: string, p: FillData): string | null {
  const q = question.toLowerCase();
  const [first, ...rest] = p.fullName.trim().split(/\s+/);
  const canada = /canad/.test(q);
  const canadian = p.visa === "Canadian PR/Citizen";
  switch (key) {
    case "first_name": return first || null;
    case "last_name": return rest.join(" ") || null;
    case "full_name": return p.fullName || null;
    case "email": return p.email || null;
    case "phone": return p.phone || null;
    case "linkedin": return p.linkedin || null;
    case "city": return p.city || null;
    case "region": return p.region || null;
    case "location": return [p.city, p.region].filter(Boolean).join(", ") || null;
    case "employer": return p.employer || null;
    case "job_title": return p.jobTitle || null;
    case "relocate": return p.relocate ? "Yes" : "No";
    case "start": return /notice/.test(q) ? p.notice || null : null;
    case "authorized":
      if (canada) return canadian ? "Yes" : null;
      return ["US Citizen", "GC", "GC EAD", "H-4 EAD", "L-2 EAD"].includes(p.visa) ? "Yes" : null;
    case "sponsorship":
      if (canada) return canadian ? "No" : null;
      if (["US Citizen", "GC", "GC EAD"].includes(p.visa)) return "No";
      return ["H-1B", "TN"].includes(p.visa) ? "Yes" : null;
    case "salary": {
      const period = /hour/.test(q) ? "hourly" : /annual|salary|year/.test(q) ? "annual" : null;
      return p.rateAmount && period === p.ratePeriod ? String(p.rateAmount) : null;
    }
    case "years": {
      const hit = p.skills.filter((s) => s.years && (" " + q.replace(/[^a-z0-9+#.]+/g, " ") + " ").includes(" " + s.name.toLowerCase() + " "));
      return hit.length === 1 ? String(hit[0]!.years) : null;
    }
    case "private": return null;
  }
}
