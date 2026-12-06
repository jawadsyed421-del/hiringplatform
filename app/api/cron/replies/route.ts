// Vercel calls this once a day (see vercel.json) so replies are found even when a student does not open the app.
import { checkEveryone } from "@/lib/email/check";

export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Not allowed" }, { status: 401 });
  return Response.json({ updated: await checkEveryone() });
}
