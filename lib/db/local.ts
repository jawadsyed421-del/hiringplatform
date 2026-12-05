// Demo storage: the same database schema, kept on this computer in .data/.
import { PGlite } from "@electric-sql/pglite";
import { mkdirSync, readFileSync } from "node:fs";
import { seed } from "../../scripts/seed";

const STUB = `create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$;`;

async function open() {
  mkdirSync(".data", { recursive: true });
  const db = new PGlite(".data/db");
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
  return db;
}

const store = globalThis as unknown as { benchDb?: Promise<PGlite> };
export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  store.benchDb ??= open().catch((e) => { store.benchDb = undefined; throw e; });
  return (await (await store.benchDb).query<T>(sql, params)).rows;
}
