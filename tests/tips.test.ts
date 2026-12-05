import { expect, it } from "vitest";

import { plainTip } from "@/lib/prep";

it("removes internal ids but keeps normal words", () => {
  expect(plainTip("Mention Kafka on AWS (e1-b2).")).toBe("Mention Kafka on AWS.");
  expect(plainTip("Use the summary and e-commerce work.")).toBe("Use the summary and e-commerce work.");
});
