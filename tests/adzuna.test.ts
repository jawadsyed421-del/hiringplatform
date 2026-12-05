import { expect, it } from "vitest";
import { toPosting } from "@/lib/auto/adzuna";

it("turns an Adzuna result into a clean job", () => {
  const p = toPosting({
    id: 123, title: "<strong>Java</strong> Developer", description: "Build <b>Spring Boot</b> services.", created: "2026-11-30T10:00:00Z",
    redirect_url: "https://www.adzuna.com/land/ad/123", company: { display_name: "Example Corp" }, location: { display_name: "Dallas, TX" },
    salary_min: 120000, salary_max: 140000, contract_time: "full_time",
  });
  expect(p).toEqual({ title: "Java Developer", employer: "Example Corp", location: "Dallas, TX", description: "Build Spring Boot services.",
    url: "https://www.adzuna.com/land/ad/123", posted: "2026-11-30", pay: "120k to 140k", type: "Full time" });
});
it("skips a result without a link", () => {
  expect(toPosting({ id: 1, title: "No link" })).toBeNull();
});
