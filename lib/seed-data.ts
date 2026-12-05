// Made-up data for the local preview. No real people or firms.
import { matchScore, type Requirement, type Status } from "./match/score.ts";

// The first company is the job portal candidates sign up to. The second exists to prove separation.
export const companies = ["Job portal", "Sample Staffing Two"];
export const PORTAL = companies[0]!;

type Skill = [name: string, years: number];
export type Candidate = {
  id: string; company: number; name: string; title: string; email: string; phone: string;
  visa: string; location: string; relocate: boolean; remote: string; rate: string; notice: string;
  recruiter: string; skills: Skill[];
  experience: { id: string; employer: string; title: string; dates: string; bullets: { id: string; text: string }[] }[];
};

const job1 = (c: string, employer: string, title: string, dates: string, ...b: string[]) =>
  ({ id: c, employer, title, dates, bullets: b.map((text, i) => ({ id: `${c}-${i + 1}`, text })) });

export const candidates: Candidate[] = [
  { id: "testy-java", company: 0, name: "Testy McExample", title: "Senior Java developer", email: "testy@example.com", phone: "(555) 010-0101",
    visa: "H-1B", location: "Dallas, TX", relocate: true, remote: "Hybrid", rate: "USD 68/hr", notice: "2 weeks", recruiter: "Riley Sample",
    skills: [["Java", 8], ["Spring Boot", 6], ["Kafka", 3], ["AWS", 4], ["PostgreSQL", 5]],
    experience: [job1("e1", "Placeholder Bank", "Senior developer", "2021 to present",
      "Built Spring Boot services that process 40,000 payments a day.", "Moved nightly batch jobs to Kafka consumers on AWS.")] },
  { id: "sample-data", company: 0, name: "Sample Fakename", title: "Data engineer", email: "sample@example.com", phone: "(555) 010-0102",
    visa: "US Citizen", location: "Austin, TX", relocate: false, remote: "Remote", rate: "USD 135,000/yr", notice: "3 weeks", recruiter: "Riley Sample",
    skills: [["Python", 6], ["SQL", 7], ["Spark", 4], ["Airflow", 3], ["Snowflake", 2]],
    experience: [job1("e2", "Demo Retail Co", "Data engineer", "2020 to present",
      "Rebuilt the sales pipeline in Spark, cutting run time from 5 hours to 50 minutes.", "Scheduled 120 daily workflows in Airflow.")] },
  { id: "demo-react", company: 0, name: "Demo Placeholder", title: "Frontend developer", email: "demo@example.com", phone: "(555) 010-0103",
    visa: "OPT", location: "Jersey City, NJ", relocate: true, remote: "Any", rate: "USD 55/hr", notice: "Immediate", recruiter: "Jordan Sample",
    skills: [["React", 4], ["TypeScript", 3], ["Next.js", 2], ["CSS", 5]],
    experience: [job1("e3", "Example Media", "UI developer", "2022 to present",
      "Rewrote the article editor in React and TypeScript.", "Cut page load time from 4.1s to 1.8s.")] },
  { id: "mock-devops", company: 0, name: "Mock Personson", title: "DevOps engineer", email: "mock@example.com", phone: "(555) 010-0104",
    visa: "Canadian PR/Citizen", location: "Toronto, ON", relocate: false, remote: "Remote", rate: "CAD 75/hr", notice: "2 weeks", recruiter: "Jordan Sample",
    skills: [["Kubernetes", 4], ["Terraform", 5], ["AWS", 6], ["Python", 3]],
    experience: [job1("e4", "Fictional Telecom", "Platform engineer", "2019 to present",
      "Managed 30 Kubernetes clusters with Terraform.", "Reduced the monthly AWS bill by 22%.")] },
  { id: "fake-qa", company: 1, name: "Fake Testerton", title: "QA automation engineer", email: "fake@example.com", phone: "(555) 010-0105",
    visa: "GC EAD", location: "Charlotte, NC", relocate: true, remote: "Hybrid", rate: "USD 52/hr", notice: "2 weeks", recruiter: "Casey Sample",
    skills: [["Selenium", 5], ["Java", 4], ["Playwright", 2], ["SQL", 4]],
    experience: [job1("e5", "Invented Insurance", "QA engineer", "2020 to present",
      "Automated 600 regression tests in Selenium.", "Added Playwright checks to the release pipeline.")] },
];

export type Job = {
  id: string; company: number; title: string; employer: string; location: string; mode: string; type: string;
  pay: string; posted: string; source: string; needs: [label: string, must: boolean][];
};

const n = (list: string): Job["needs"] => list.split(",").map((s) => (s.endsWith("?") ? [s.slice(0, -1), false] : [s, true]));
const rows: [number, string, string, string, string, string, string, string][] = [
  [0, "Java backend developer", "Example Payments", "Dallas, TX", "Hybrid", "Contract", "USD 70/hr", "Java,Spring Boot,Kafka,Kubernetes?,AWS?"],
  [0, "Senior Java engineer", "Sample Logistics", "Plano, TX", "Onsite", "Full-time", "USD 140,000", "Java,Microservices,PostgreSQL,AWS?"],
  [0, "Data engineer", "Demo Health", "Remote, US", "Remote", "Contract", "USD 72/hr", "Python,SQL,Spark,Airflow?,dbt?"],
  [0, "Analytics engineer", "Placeholder Foods", "Austin, TX", "Hybrid", "Full-time", "Not stated", "SQL,dbt,Snowflake,Python?"],
  [0, "React developer", "Fictional Travel", "New York, NY", "Hybrid", "Contract", "USD 60/hr", "React,TypeScript,Jest?,Next.js?"],
  [0, "Frontend engineer", "Mock Learning", "Remote, US", "Remote", "Full-time", "USD 115,000", "React,CSS,Accessibility,GraphQL?"],
  [0, "DevOps engineer", "Invented Energy", "Remote, Canada", "Remote", "Contract", "CAD 80/hr", "Kubernetes,Terraform,AWS,Go?"],
  [0, "Site reliability engineer", "Example Games", "Vancouver, BC", "Hybrid", "Full-time", "CAD 150,000", "Kubernetes,Python,Prometheus,Terraform?"],
  [0, "Cloud engineer", "Sample Bank", "Toronto, ON", "Hybrid", "Contract", "Not stated", "AWS,Terraform,Networking?"],
  [0, "Full stack developer", "Demo Insurance", "Chicago, IL", "Hybrid", "Contract", "USD 65/hr", "Java,React,SQL?,AWS?"],
  [0, "Platform developer", "Placeholder Media", "Dallas, TX", "Remote", "Full-time", "USD 130,000", "Java,Kafka,PostgreSQL?"],
  [0, "Python developer", "Fictional Labs", "Austin, TX", "Onsite", "Contract", "USD 62/hr", "Python,SQL,Django?"],
  [1, "QA automation engineer", "Mock Mortgage", "Charlotte, NC", "Hybrid", "Contract", "USD 55/hr", "Selenium,Java,SQL?,Playwright?"],
  [1, "SDET", "Invented Retail", "Remote, US", "Remote", "Full-time", "USD 110,000", "Java,Playwright,API testing,CI?"],
  [1, "Test lead", "Example Utilities", "Raleigh, NC", "Onsite", "Full-time", "Not stated", "Selenium,Test planning,Team lead"],
  [1, "QA analyst", "Sample Clinic", "Charlotte, NC", "Onsite", "Contract", "USD 45/hr", "SQL,Manual testing,Jira?"],
  [1, "Performance tester", "Demo Airlines", "Atlanta, GA", "Hybrid", "Contract", "USD 58/hr", "JMeter,SQL,Java?"],
  [1, "Automation architect", "Placeholder Finance", "Remote, US", "Remote", "Contract", "USD 85/hr", "Selenium,Playwright,Architecture,AWS?"],
  [1, "Mobile QA engineer", "Fictional Fitness", "Miami, FL", "Hybrid", "Full-time", "USD 100,000", "Appium,Java,CI?"],
  [1, "Release engineer", "Mock Software", "Remote, US", "Remote", "Full-time", "Not stated", "CI,Git,SQL?"],
];
export const jobs: Job[] = rows.map(([company, title, employer, location, mode, type, pay, needs], i) => ({
  id: `job-${i + 1}`, company, title, employer, location, mode, type, pay, needs: n(needs),
  posted: `2026-12-0${1 + (i % 5)}`, source: ["Greenhouse", "Lever", "Ashby", "Client careers page"][i % 4]!,
}));

// Preview rule only: exact skill name = proven, related skill = partial. The AI replaces this in step 6.
const related: Record<string, string> = { Microservices: "Spring Boot", dbt: "SQL", "API testing": "Playwright", CI: "Playwright", Kubernetes: "AWS", Networking: "AWS" };

export function requirementsFor(c: Candidate, j: Job): Requirement[] {
  const find = (skill: string) => c.skills.find(([s]) => s === skill);
  return j.needs.map(([label, must]) => {
    const exact = find(label);
    const near = related[label] ? find(related[label]!) : undefined;
    const hit = exact ?? near;
    const status: Status = exact ? "proven" : near ? "partial" : "missing";
    return { label, must, status, evidence: hit ? `${hit[0]}, ${hit[1]} years in profile` : null };
  });
}

export function topMatches(c: Candidate) {
  return jobs.filter((j) => j.company === c.company)
    .map((job) => { const reqs = requirementsFor(c, job); return { job, reqs, score: matchScore(reqs) }; })
    .sort((a, b) => b.score - a.score);
}

export const recruiters = ["Riley Sample", "Jordan Sample", "Casey Sample"];
