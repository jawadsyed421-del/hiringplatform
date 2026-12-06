import { describe, expect, it } from "vitest";
import { boardList, fromAshby, fromGreenhouse, fromLever, homeCountry, jobCountries, type Listed, relevance, type Wanted } from "@/lib/auto/boards";

describe("reading company job feeds", () => {
  it("reads a Greenhouse job and cleans its text", () => {
    const j = fromGreenhouse("figma", {
      id: 42, title: "Software Engineer, Backend", absolute_url: "https://boards.greenhouse.io/figma/jobs/42", company_name: "Figma",
      location: { name: "Remote - US" }, first_published: "2026-11-20T10:00:00-05:00", content: "&lt;p&gt;Build APIs &amp; services.&lt;/p&gt;",
    })!;
    expect(j).toMatchObject({ title: "Software Engineer, Backend", employer: "Figma", location: "Remote - US", description: "Build APIs & services.",
      url: "https://boards.greenhouse.io/figma/jobs/42", posted: "2026-11-20", remote: true, ats: "greenhouse", ref: "42" });
  });
  it("reads a Lever job, including its lists and job type", () => {
    const j = fromLever("spotify", {
      id: "a1", text: "Data Engineer", hostedUrl: "https://jobs.lever.co/spotify/a1", createdAt: Date.UTC(2026, 10, 1),
      categories: { location: "New York", commitment: "Full-time" }, descriptionPlain: "Intro.", workplaceType: "onsite",
      lists: [{ text: "What you'll do", content: "<li>Build pipelines</li>" }],
    })!;
    expect(j).toMatchObject({ title: "Data Engineer", employer: "Spotify", location: "New York", type: "Full time", posted: "2026-11-01", remote: false });
    expect(j.description).toContain("Build pipelines");
  });
  it("reads an Ashby job and skips unlisted ones", () => {
    const base = { id: "x", title: "ML Engineer", jobUrl: "https://jobs.ashbyhq.com/openai/x", location: "San Francisco", isRemote: false,
      employmentType: "FullTime", descriptionPlain: "Train models.", publishedAt: "2026-11-25T00:00:00Z" };
    expect(fromAshby("openai", base)).toMatchObject({ employer: "OpenAI", type: "Full time", description: "Train models." });
    expect(fromAshby("openai", { ...base, isListed: false })).toBeNull();
    expect(fromAshby("openai", { title: "No link" })).toBeNull();
  });
  it("adds extra boards from settings and ignores bad ones", () => {
    const list = boardList("lever:acme, greenhouse:bad!slug, nope:x, ashby:openai");
    expect(list).toContainEqual({ ats: "lever", slug: "acme" });
    expect(list.filter((b) => b.ats === "ashby" && b.slug === "openai")).toHaveLength(1);
    expect(list.some((b) => b.slug === "x" || b.slug === "bad")).toBe(false);
  });
});

describe("choosing relevant jobs", () => {
  const job = (title: string, location = "New York, NY", remote = false): Listed =>
    ({ ats: "greenhouse", board: "b", ref: "1", title, employer: "E", location, description: "", url: `https://x/${title}`, posted: null, pay: null, type: null, remote });
  const java: Wanted = { titles: ["Java Developer"], skills: ["Java", "Spring Boot", "AWS"], city: "Dallas", region: "TX", remoteOnly: false };

  it("keeps jobs whose title fits and drops the rest", () => {
    expect(relevance(job("Senior Java Developer"), java)).toBeGreaterThan(0);
    expect(relevance(job("Account Executive, Enterprise"), java)).toBe(0);
    expect(relevance(job("Recruiting Coordinator"), java)).toBe(0);
  });
  it("prefers the candidate's city, then remote", () => {
    const here = relevance(job("Java Developer", "Dallas, TX"), java);
    const remote = relevance(job("Java Developer", "Remote", true), java);
    const far = relevance(job("Java Developer", "London"), java);
    expect(here).toBeGreaterThan(remote);
    expect(remote).toBeGreaterThan(far);
  });
  it("for remote-only candidates, keeps remote jobs over office jobs", () => {
    const w = { ...java, remoteOnly: true };
    expect(relevance(job("Java Developer", "Remote - US", true), w)).toBeGreaterThan(relevance(job("Java Developer", "Austin, TX"), w));
  });
});

describe("location rules", () => {
  const job = (location: string, remote = false): Listed =>
    ({ ats: "greenhouse", board: "b", ref: "1", title: "Java Developer", employer: "E", location, description: "", url: `https://x/${location}`, posted: null, pay: null, type: null, remote });
  const dallas: Wanted = { titles: ["Java Developer"], skills: [], city: "Dallas", region: "TX", remoteOnly: false };

  it("works out countries from locations", () => {
    expect([...jobCountries("Bengaluru, India")]).toEqual(["other"]);
    expect([...jobCountries("San Mateo, CA, United States")]).toEqual(["us"]);
    expect([...jobCountries("Toronto Canada, San Francisco")].sort()).toEqual(["ca", "us"]);
    expect(jobCountries("Remote").size).toBe(0);
    expect(homeCountry("TX")).toBe("us");
    expect(homeCountry("Ontario")).toBe("ca");
    expect(homeCountry("Punjab")).toBeNull();
  });
  it("never shows a US candidate jobs only in another country", () => {
    expect(relevance(job("Bengaluru, India"), dallas)).toBe(0);
    expect(relevance(job("Remote, Poland", true), dallas)).toBe(0);
    expect(relevance(job("Austin, TX"), dallas)).toBeGreaterThan(0);
    expect(relevance(job("Remote", true), dallas)).toBeGreaterThan(0);
    expect(relevance(job("London; New York, NY"), dallas)).toBeGreaterThan(0);
  });
  it("shows remote-only candidates remote jobs only", () => {
    const w = { ...dallas, remoteOnly: true };
    expect(relevance(job("Austin, TX"), w)).toBe(0);
    expect(relevance(job("Remote - US", true), w)).toBeGreaterThan(0);
  });
});

describe("reading long real ads", () => {
  it("sends the AI the requirements part of a long ad", async () => {
    const { adFocus } = await import("@/lib/auto/find");
    const ad = "About us. ".repeat(500) + "Requirements: 5+ years of Java and Kubernetes.";
    expect(adFocus(ad)).toContain("Requirements: 5+ years of Java");
    expect(adFocus(ad).length).toBeLessThanOrEqual(3000);
    expect(adFocus("Short ad.")).toBe("Short ad.");
  });
});

describe("common title words are not enough", () => {
  const job = (title: string): Listed =>
    ({ ats: "greenhouse", board: "b", ref: "1", title, employer: "E", location: "Remote - US", description: "", url: `https://x/${title}`, posted: null, pay: null, type: null, remote: true });
  const testy: Wanted = { titles: ["Senior Java developer", "Senior developer"], skills: ["Java", "Spring Boot", "Kafka", "AWS", "PostgreSQL"], city: "Dallas", region: "TX", remoteOnly: false };

  it("drops jobs that only share words like 'developer' or 'engineer'", () => {
    expect(relevance(job("Senior Developer Advocate"), testy)).toBe(0);
    expect(relevance(job("Developer Marketing Manager"), testy)).toBe(0);
    expect(relevance(job("Senior Software Engineer, Developer Infrastructure"), testy)).toBe(0);
    expect(relevance(job("Complaints Analyst III"), { ...testy, titles: ["Data Analyst"], skills: ["SQL"] })).toBe(0);
  });
  it("keeps jobs that name the actual work or a skill", () => {
    expect(relevance(job("Java Developer"), testy)).toBeGreaterThan(0);
    expect(relevance(job("Backend Engineer, Kafka Platform"), testy)).toBeGreaterThan(0);
    expect(relevance(job("Senior Data Analyst"), { ...testy, titles: ["Data Analyst"], skills: ["SQL"] })).toBeGreaterThan(0);
  });
  it("drops a different kind of work even when a skill is in the title", () => {
    expect(relevance(job("Java Developer Advocate"), testy)).toBe(0);
  });
});

it("skips places it cannot confirm are in the candidate's country, keeps plain remote", () => {
  const job = (location: string, remote = false): Listed =>
    ({ ats: "greenhouse", board: "b", ref: "1", title: "Java Developer", employer: "E", location, description: "", url: `https://x/${location}`, posted: null, pay: null, type: null, remote });
  const dallas: Wanted = { titles: ["Java Developer"], skills: ["Java"], city: "Dallas", region: "TX", remoteOnly: false };
  expect(relevance(job("Romania"), dallas)).toBe(0);
  expect(relevance(job("Norway"), dallas)).toBe(0);
  expect(relevance(job("Remote", true), dallas)).toBeGreaterThan(0);
  expect(relevance(job("Remote, Global", true), dallas)).toBeGreaterThan(0);
  expect(relevance(job("United States"), dallas)).toBeGreaterThan(0);
});
