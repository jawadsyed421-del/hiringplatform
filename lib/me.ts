// The signed-in candidate's own record. Pages call this; it never takes an id from the URL.
import { redirect } from "next/navigation";
import { requireCandidate } from "./auth";
import { candidates } from "./db/queries";

export async function myRecord(needProfile = true) {
  const v = await requireCandidate();
  const [c] = await candidates({ company_id: v.company_id, user_id: v.id });
  if (!c) redirect("/login");
  if (needProfile && !c.has_profile) redirect("/onboarding");
  return { v, c };
}
