import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { seed } from "../scripts/seed";

it("the made-up data fits the real schema", async () => {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$;`);
  await db.exec(readFileSync("supabase/migrations/0001_schema.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0002_auto_apply.sql", "utf8"));
  await seed(db);
  const n = async (t: string) => Number((await db.query<{ n: number }>(`select count(*) n from ${t}`)).rows[0]!.n);
  expect(await n("candidates")).toBe(5);
  expect(await n("jobs")).toBe(20);
  expect(await n("companies where name <> 'Platform'")).toBe(2);
});
