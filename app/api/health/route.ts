import { onSupabase, q, supabaseCa } from "@/lib/db/local";

export const dynamic = "force-dynamic";

/** Setup check: says which settings are filled and whether the database answers. Shows yes/no only, never a value. */
export async function GET() {
  const set = (k: string) => (process.env[k]?.trim() ? "set" : "MISSING");
  const settings = Object.fromEntries(
    ["DATABASE_URL", "AI_PROVIDER", "AI_BASE_URL", "AI_API_KEY", "AI_MODEL", "ADMIN_EMAIL", "ADMIN_PASSWORD", "SUPER_ADMIN_EMAIL", "SUPER_ADMIN_PASSWORD"]
      .map((k) => [k, set(k)]));
  let certificate = "found";
  try { supabaseCa(); } catch { certificate = "MISSING: add supabase/ca.crt to the project, or SUPABASE_CA_CERT in Vercel"; }

  let database = "ok";
  let tables = "";
  try {
    const [r] = await q<{ n: number; login: boolean; auto: boolean }>(
      `select count(*)::int n,
         bool_or(tablename = 'local_sessions') login,
         exists (select 1 from information_schema.columns where table_name = 'matches' and column_name = 'resume_version_id') auto
       from pg_tables where schemaname = 'public'`);
    tables = !r || r.n === 0 ? "MISSING: run npm run db:setup"
      : !r.login || !r.auto ? "OLD: run npm run db:setup again (it only adds what is new)"
      : `ok (${r.n} tables)`;
  } catch (e) {
    const err = e as { code?: string; message?: string };
    database = `FAILED: ${err.code ?? (err.message ?? "unknown").split("\n")[0]!.slice(0, 160)}`;
  }

  return Response.json({ where: onSupabase() ? "online (Supabase)" : "this computer (.data)", settings, certificate, database, tables },
    { headers: { "cache-control": "no-store" } });
}
