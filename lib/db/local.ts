// Storage. On Vercel (or with USE_SUPABASE=1): the Supabase Postgres database in DATABASE_URL.
// Otherwise, on this computer: the same schema in a small database kept in .data/.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import type { Pool } from "pg";

type Runner = (sql: string, params: unknown[]) => Promise<unknown[]>;

const STUB = `create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$;`;

/** Supabase's certificate, so the connection is encrypted AND checked. Env var first (easiest on Vercel), then the file. */
export function supabaseCa(): string {
  const env = process.env.SUPABASE_CA_CERT?.replace(/\\n/g, "\n").trim();
  if (env) return env;
  if (existsSync("supabase/ca.crt")) return readFileSync("supabase/ca.crt", "utf8");
  throw new Error("Missing the Supabase certificate. Set SUPABASE_CA_CERT or add supabase/ca.crt (Supabase: Database settings, SSL Configuration, Download certificate).");
}

export const onSupabase = () => Boolean(process.env.VERCEL || process.env.USE_SUPABASE === "1");

async function openSupabase(): Promise<Runner> {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set. Add it in Vercel: Settings, Environment Variables.");
  const { default: pg } = await import("pg");
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.delete("sslmode"); // so the certificate below is used and verified
  // Serverless: few connections per instance. Use Supabase's pooler address (port 6543) in DATABASE_URL.
  const pool: Pool = new pg.Pool({ connectionString: url.toString(), ssl: { ca: supabaseCa() }, max: 3, idleTimeoutMillis: 10_000 });
  return async (sql, params) => (await pool.query(sql, params)).rows;
}

async function openLocal(): Promise<Runner> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { seed } = await import("../../scripts/seed");
  mkdirSync(".data", { recursive: true });
  const db: PGlite = new PGlite(".data/db");
  const { rows } = await db.query<{ n: number }>("select count(*)::int n from pg_tables where schemaname='public'");
  if (rows[0]!.n === 0) {
    await db.transaction(async (tx) => {
      await tx.exec(STUB);
      await tx.exec(readFileSync("supabase/migrations/0001_schema.sql", "utf8"));
      await tx.exec(readFileSync("supabase/local-auth.sql", "utf8"));
      await seed(tx);
    });
  }
  // Later migrations are written so they can run on every start.
  await db.exec(readFileSync("supabase/migrations/0002_auto_apply.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0003_replies.sql", "utf8"));
  return async (sql, params) => (await db.query(sql, params)).rows;
}

const store = globalThis as unknown as { benchDb?: Promise<Runner> };
export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  store.benchDb ??= (onSupabase() ? openSupabase() : openLocal()).catch((e) => { store.benchDb = undefined; throw e; });
  return (await (await store.benchDb)(sql, params)) as T[];
}
