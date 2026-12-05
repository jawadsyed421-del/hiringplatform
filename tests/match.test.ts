import { expect, it } from "vitest";
import { requirements } from "@/lib/match/preview";

const skills = [{ name: "React.js", years: 3 }, { name: "Spring Boot", years: 2 }];
const work = [{ employer: "Placeholder Bank", title: "Developer", bullets: [{ text: "Moved nightly jobs to Kafka consumers." }] }];

it("treats React and React.js as the same skill", () => {
  expect(requirements(skills, [["React", true]])[0]!.status).toBe("proven");
});
it("finds a skill used in a resume bullet and says where", () => {
  const [r] = requirements(skills, [["Kafka", true]], work);
  expect(r!.status).toBe("proven");
  expect(r!.evidence).toContain("Placeholder Bank");
});
it("counts a close skill as partial", () => {
  expect(requirements(skills, [["Spring", false]])[0]!.status).toBe("partial");
});
it("never claims a skill that is nowhere in the resume", () => {
  expect(requirements(skills, [["Kubernetes", true]], work)[0]).toMatchObject({ status: "missing", evidence: null });
});
