// Supabase setup. Empty database: tables, security rules, made-up data, isolation check.
import { readFileSync } from "node:fs";
import pg from "pg";
import { supabaseCa } from "../lib/db/local.ts";
import { seed } from "./seed.ts";

process.loadEnvFile(".env.local");
const url = new URL(process.env.DATABASE_URL!);
url.searchParams.delete("sslmode"); // so the certificate below is used and verified
const db = new pg.Client({ connectionString: url.toString(), ssl: { ca: supabaseCa() } });
await db.connect();
try {
  const LOGIN = readFileSync("supabase/local-auth.sql", "utf8") +
    // Login tables: only the server may read them. Security on and no rules, so the public Supabase API sees nothing.
    "\nalter table local_credentials enable row level security; alter table local_sessions enable row level security;";
  const existing = await db.query("select count(*)::int n from pg_tables where schemaname='public'");
  if (existing.rows[0].n > 0) {
    // Set up before: only add what is new. Both files are safe to run again; no data is removed.
    await db.query("begin");
    await db.query(readFileSync("supabase/migrations/0002_auto_apply.sql", "utf8"));
    await db.query(readFileSync("supabase/migrations/0003_replies.sql", "utf8"));
    await db.query(LOGIN);
    await db.query("commit");
    console.log("Database was already set up. Added the newer parts (automatic job search, login tables, email replies). Nothing was removed.");
    process.exit(0);
  }

  await db.query("begin");
  await db.query(readFileSync("supabase/migrations/0001_schema.sql", "utf8"));
  await db.query(readFileSync("supabase/migrations/0002_auto_apply.sql", "utf8"));
    await db.query(readFileSync("supabase/migrations/0003_replies.sql", "utf8"));
  await db.query(LOGIN);
  await seed(db);

  // Every signed-in user must see only their own company. Simulates each login inside the same transaction.
  const people = (await db.query("select id, company_id, role from users where role <> 'super_admin'")).rows;
  const tables: string[] = (await db.query("select tablename t from pg_tables where schemaname='public'")).rows.map((r) => r.t);
  for (const p of people) {
    await db.query("select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)",
      [JSON.stringify({ sub: p.id, role: "authenticated" }), p.id]);
    await db.query("set local role authenticated");
    for (const t of tables) {
      if (["job_queue", "local_credentials", "local_sessions", "email_links"].includes(t)) continue; // server only
      const leak = await db.query(`select count(*)::int n from ${t} where company_id <> $1`, [p.company_id]);
      if (leak.rows[0].n !== 0) throw new Error(`Isolation failed on ${t}`);
    }
    await db.query("reset role");
  }
  await db.query("commit");
  console.log(`Done. ${tables.length} tables created, made-up data loaded, isolation checked for ${people.length} users.`);
} catch (e) {
  await db.query("rollback").catch(() => {});
  console.error("Setup stopped and was rolled back:", (e as Error).message);
  process.exitCode = 1;
} finally {
  await db.end();
}
