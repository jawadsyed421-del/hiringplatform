import { z } from "zod";
import type { Viewer } from "./auth";
import { aiReady, generateJSON } from "./ai";
import { requirementsPrompt } from "./ai/prompts/requirements.v1";
import { logUsage } from "./db/queries";
import type { Need } from "./match/preview";

export const Needs = z.object({ needs: z.array(z.object({ label: z.string(), must: z.boolean() })).max(15) });

export async function readNeeds(v: Viewer, description: string): Promise<Need[]> {
  if (!aiReady()) return [];
  const out = await generateJSON("job requirements", Needs, requirementsPrompt(description), (u) => logUsage(v, "requirements", u));
  return out.needs.map((n) => [n.label, n.must]);
}
