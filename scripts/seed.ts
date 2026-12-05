// Loads the made-up data. Works with any client that has query(sql, params).
import { createHash, randomUUID } from "node:crypto";
import { candidates, companies, jobs, recruiters, topMatches } from "../lib/seed-data.ts";

export type Db = { query: (sql: string, params?: unknown[]) => Promise<unknown> };

const slug = (s: string) => s.toLowerCase().split(" ").join(".");

export async function seed(db: Db) {
  const insert = (table: string, row: Record<string, unknown>) => {
    const cols = Object.keys(row);
    const marks = cols.map((_, i) => `$${i + 1}`).join(",");
    return db.query(`insert into ${table} (${cols.join(",")}) values (${marks})`, Object.values(row));
  };

  const companyIds = companies.map(() => randomUUID());
  for (const [i, name] of companies.entries()) await insert("companies", { id: companyIds[i], name });

  const platform = randomUUID();
  await insert("companies", { id: platform, name: "Platform" });

  const user = async (company_id: string, role: string, full_name: string, email: string) => {
    const id = randomUUID();
    await insert("users", { id, company_id, role, full_name, email });
    return id;
  };
  await user(platform, "super_admin", "Platform owner", "owner@example.com");
  await user(companyIds[0]!, "company_admin", "Alex Sample", "admin.one@example.com");
  await user(companyIds[1]!, "company_admin", "Morgan Sample", "admin.two@example.com");

  const recruiterIds = new Map<string, string>();
  for (const name of recruiters) {
    const company = candidates.find((c) => c.recruiter === name)!.company;
    recruiterIds.set(name, await user(companyIds[company]!, "recruiter", name, `${slug(name)}@example.com`));
  }

  const jobIds = new Map<string, string>();
  for (const j of jobs) {
    const id = randomUUID();
    jobIds.set(j.id, id);
    const company_id = companyIds[j.company]!;
    await insert("jobs", {
      id, company_id, title: j.title, employer: j.employer, location: j.location, work_mode: j.mode,
      employment_type: j.type, pay: j.pay, posted_on: j.posted, source: j.source,
      dedupe_hash: createHash("sha256").update(`${j.title}|${j.employer}|${j.location}`.toLowerCase()).digest("hex"),
    });
    await insert("job_requirements", { company_id, job_id: id, data: JSON.stringify({ needs: j.needs }) });
  }

  for (const c of candidates) {
    const id = randomUUID();
    const company_id = companyIds[c.company]!;
    const [currency, rest] = c.rate.split(" ") as [string, string];
    const [amount, period] = rest.split("/") as [string, string];
    const [city, region] = c.location.split(", ");
    await insert("candidates", {
      id, company_id, recruiter_id: recruiterIds.get(c.recruiter), full_name: c.name, title: c.title,
      email: c.email, phone: c.phone, visa_status: c.visa, city, region,
      willing_to_relocate: c.relocate, remote_preference: c.remote,
      rate_currency: currency, rate_amount: Number(amount.split(",").join("")),
      rate_period: period === "hr" ? "hourly" : "annual", notice_period: c.notice,
    });
    await insert("candidate_profiles", { company_id, candidate_id: id, data: JSON.stringify({ summary: `${c.title} with experience in ${c.skills.slice(0, 3).map((s) => s[0]).join(", ")}.`, skills: c.skills.map(([name, years]) => ({ name, years })), experience: c.experience, education: [], certifications: [] }) });
    for (const m of topMatches(c)) {
      await insert("matches", { company_id, candidate_id: id, job_id: jobIds.get(m.job.id), score: m.score, details: JSON.stringify({ requirements: m.reqs }) });
    }
  }
}
