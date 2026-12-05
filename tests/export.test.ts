import { expect, it } from "vitest";
import { readResume } from "@/lib/resume/read";
import { resumeDocx } from "@/lib/resume/docx";
import { resumePdf } from "@/lib/resume/pdf";
import type { Resume } from "@/lib/tailor";

const r: Resume = {
  name: "Testy McExample", email: "testy@example.com", phone: "(555) 010-0101", location: "Dallas, TX",
  summary: { text: "Java developer with payment systems experience.", source_ids: ["summary"] }, skills: ["Java", "Kafka"],
  experience: [{ id: "e1", employer: "Placeholder Bank", title: "Developer", dates: "2021 to present", bullets: [{ text: "Built payment services.", source_ids: ["b1"] }] }],
  education: [], certifications: [], rejected: 0,
};

it("PDF is US Letter and its text can be read back", async () => {
  const pdf = await resumePdf(r);
  expect(pdf.toString("latin1")).toContain("612 792");
  expect(await readResume("a.pdf", new Uint8Array(pdf))).toContain("Placeholder Bank");
});
it("DOCX can be read back", async () => {
  expect(await readResume("a.docx", new Uint8Array(await resumeDocx(r)))).toContain("Placeholder Bank");
});
