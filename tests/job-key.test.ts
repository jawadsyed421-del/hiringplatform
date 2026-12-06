import { describe, expect, it } from "vitest";
import { jobKey } from "../lib/job-key";

describe("jobKey", () => {
  const lever = "https://jobs.lever.co/acme/0a1b2c3d-1111-4222-8333-444455556666";
  const ashby = "https://jobs.ashbyhq.com/acme/0a1b2c3d-1111-4222-8333-444455556666";
  it("treats the ad and its apply page as one job", () => {
    expect(jobKey(`${lever}/apply`)).toBe(jobKey(lever));
    expect(jobKey(`${ashby}/application?utm_source=x`)).toBe(jobKey(ashby));
    expect(jobKey("https://job-boards.greenhouse.io/acme/jobs/123?gh_src=x")).toBe(jobKey("https://boards.greenhouse.io/acme/jobs/123"));
    expect(jobKey("https://careers.acme.com/open-roles?gh_jid=123")).toBe("greenhouse:123");
  });
  it("keeps different jobs apart", () => {
    expect(jobKey("https://job-boards.greenhouse.io/acme/jobs/123")).not.toBe(jobKey("https://job-boards.greenhouse.io/acme/jobs/124"));
    expect(jobKey("https://example.com/a?x=1")).toBe(jobKey("https://example.com/a"));
    expect(jobKey("https://example.com/a")).not.toBe(jobKey("https://example.com/b"));
  });
});
