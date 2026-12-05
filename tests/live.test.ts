// Real AI call with made-up data. Runs only with: LIVE_AI=1
import { describe, expect, it } from "vitest";
import { generateJSON } from "@/lib/ai";
import { tailorPrompt } from "@/lib/ai/prompts/tailor.v1";
import { parsePrompt } from "@/lib/ai/prompts/parse.v1";
import { ParsedResume, toProfile } from "@/lib/profile/schema";
import { buildResume, TailorOutput } from "@/lib/tailor";

describe.runIf(process.env.LIVE_AI)("live AI", () => {
  it("parses and tailors a made-up resume", async () => {
    process.loadEnvFile(".env.local");
    const t0 = Date.now();
    const parsed = await generateJSON("resume", ParsedResume, parsePrompt(
      "Testy McExample\nSenior Java developer\ntesty@example.com (555) 010-0101\nSkills: Java 8 years, Kafka 3 years, AWS\nPlaceholder Bank, Senior developer, 2021 to present\n- Built Spring Boot services that process 40,000 payments a day.\n- Moved nightly batch jobs to Kafka consumers on AWS."));
    const profile = toProfile(parsed);
    console.log("parse ms", Date.now() - t0, parsed.name, profile.experience.length, "jobs", profile.skills.length, "skills");
    const t1 = Date.now();
    const ai = await generateJSON("tailored resume", TailorOutput, tailorPrompt(profile, "Java backend developer. Kafka, AWS, Kubernetes.", ["Java", "Kafka", "Kubernetes"]));
    const r = buildResume({ name: "Testy", email: "", phone: "", location: "" }, profile, ["Java", "Kafka", "Kubernetes"], ai);
    console.log("tailor ms", Date.now() - t1, "rejected", r.rejected, JSON.stringify(r.experience[0]!.bullets.map((b) => b.text)));
    expect(r.skills).not.toContain("Kubernetes");
  }, 400_000);
});
