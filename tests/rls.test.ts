import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

// Stand-in for what Supabase provides, then the real migration.
const SUPABASE_STUB = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
`;

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const A = id(1), B = id(2);
const adminA = id(11), recA = id(12), recA2 = id(13), adminB = id(21), superU = id(99), platform = id(9);

let db: PGlite;
let tables: string[];

async function seedCompany(c: string, admin: string, rec: string, k: number) {
  const cand = id(k + 1), job = id(k + 2), rv = id(k + 3), app = id(k + 4), ses = id(k + 5);
  await db.exec(`
    insert into companies (id,name) values ('${c}','Firm ${k}');
    insert into users (id,company_id,role,full_name,email) values
      ('${admin}','${c}','company_admin','Admin','admin${k}@example.com'),
      ('${rec}','${c}','recruiter','Rec','rec${k}@example.com');
    insert into invitations (company_id,email,token_hash,expires_at) values ('${c}','x@example.com','h',now());
    insert into candidates (id,company_id,recruiter_id,full_name) values ('${cand}','${c}','${rec}','Test Person');
    insert into candidate_profiles (company_id,candidate_id,data) values ('${c}','${cand}','{}');
    insert into resume_files (company_id,candidate_id,storage_path) values ('${c}','${cand}','p');
    insert into job_sources (company_id,kind) values ('${c}','greenhouse');
    insert into jobs (id,company_id,title,employer,source,dedupe_hash) values ('${job}','${c}','Dev','Acme','test','h${k}');
    insert into job_requirements (company_id,job_id,data) values ('${c}','${job}','{}');
    insert into saved_searches (company_id,candidate_id,query) values ('${c}','${cand}','{}');
    insert into matches (company_id,candidate_id,job_id,score,details) values ('${c}','${cand}','${job}',50,'{}');
    insert into resume_versions (id,company_id,candidate_id,job_id,content,source_map) values ('${rv}','${c}','${cand}','${job}','{}','{}');
    insert into applications (id,company_id,candidate_id,job_id,resume_version_id,recruiter_id) values ('${app}','${c}','${cand}','${job}','${rv}','${rec}');
    insert into application_events (company_id,application_id,status) values ('${c}','${app}','applied');
    insert into recruiter_contacts (company_id,job_id,name) values ('${c}','${job}','Pat');
    insert into interview_sessions (id,company_id,candidate_id) values ('${ses}','${c}','${cand}');
    insert into interview_answers (company_id,session_id,candidate_id,question) values ('${c}','${ses}','${cand}','q');
    insert into practice_links (company_id,candidate_id,token_hash,expires_at) values ('${c}','${cand}','h',now());
    insert into extension_tokens (company_id,user_id,token_hash,expires_at) values ('${c}','${rec}','h',now());
    insert into ai_usage (company_id,task,model,input_tokens,output_tokens) values ('${c}','parse','m',1,1);
    insert into job_queue (company_id,kind,payload) values ('${c}','parse','{}');
    insert into audit_log (company_id,action,table_name) values ('${c}','create','candidates');
  `);
}

async function as<T>(user: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${user}';`);
  try { return await fn(); } finally { await db.exec("reset role; reset request.jwt.claim.sub;"); }
}
const count = async (sql: string) => Number((await db.query<{ n: number }>(`select count(*) as n from ${sql}`)).rows[0]!.n);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  await db.exec(readFileSync("supabase/migrations/0001_schema.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0002_auto_apply.sql", "utf8"));
  await seedCompany(A, adminA, recA, 100);
  await seedCompany(B, adminB, id(22), 200);
  await db.exec(`insert into users (id,company_id,role,full_name,email) values ('${recA2}','${A}','recruiter','Rec 2','rec2@example.com');
    insert into companies (id,name) values ('${platform}','Platform');
    insert into users (id,company_id,role,full_name,email) values ('${superU}','${platform}','super_admin','Owner','owner@example.com');`);
  tables = (await db.query<{ tablename: string }>("select tablename from pg_tables where schemaname='public'")).rows.map((r) => r.tablename);
});

describe("company isolation", () => {
  it("every table has company_id and row level security", async () => {
    expect(tables.length).toBe(22);
    for (const t of tables) {
      expect(await count(`information_schema.columns where table_name='${t}' and column_name='company_id'`), t).toBe(1);
      expect(await count(`pg_class where relname='${t}' and relrowsecurity`), t).toBe(1);
    }
  });

  it("no user of firm B can read any row of firm A, in any table", async () => {
    for (const t of tables) {
      expect(await count(`${t} where company_id='${A}'`), `${t} has test data`).toBeGreaterThan(0);
      for (const u of [adminB, id(22)]) {
        expect(await as(u, () => count(`${t} where company_id='${A}'`)), t).toBe(0);
      }
    }
  });

  it("firm B cannot update or delete firm A rows", async () => {
    for (const t of tables) {
      const before = await count(`${t} where company_id='${A}'`);
      await as(adminB, () => db.exec(`delete from ${t} where company_id='${A}'`));
      expect(await count(`${t} where company_id='${A}'`), t).toBe(before);
    }
  });

  it("firm B cannot write rows into firm A", async () => {
    await expect(as(adminB, () => db.exec(`insert into jobs (company_id,title,employer,source,dedupe_hash) values ('${A}','x','y','z','new')`))).rejects.toThrow();
    await expect(as(adminB, () => db.exec(`insert into candidates (company_id,full_name) values ('${A}','x')`))).rejects.toThrow();
  });

  it("a row cannot point at another firm's candidate", async () => {
    await expect(db.exec(`insert into saved_searches (company_id,candidate_id,query) values ('${B}','${id(101)}','{}')`)).rejects.toThrow();
  });

  it("signed-out visitors read nothing", async () => {
    await db.exec("set role anon");
    try {
      for (const t of tables) await expect(db.query(`select * from ${t}`), t).rejects.toThrow(/permission denied/);
    } finally { await db.exec("reset role"); }
  });
});

describe("roles", () => {
  it("recruiters see only assigned candidates", async () => {
    expect(await as(recA, () => count("candidates"))).toBe(1);
    expect(await as(recA2, () => count("candidates"))).toBe(0);
    expect(await as(recA2, () => count("applications"))).toBe(0);
    expect(await as(adminA, () => count("candidates"))).toBe(1);
  });
  it("super admin sees all companies", async () => {
    expect(await as(superU, () => count("candidates"))).toBe(2);
  });
  it("a recruiter cannot promote themselves", async () => {
    await as(recA, () => db.exec(`update users set role='company_admin' where id='${recA}'`));
    expect(await count(`users where id='${recA}' and role='recruiter'`)).toBe(1);
  });
  it("a company admin cannot create a super admin", async () => {
    await expect(as(adminA, () => db.exec(`update users set role='super_admin' where id='${recA}'`))).rejects.toThrow();
  });
});

describe("candidate accounts", () => {
  const me1 = id(31), me2 = id(32), cand1 = id(41), cand2 = id(42);
  beforeAll(async () => {
    await db.exec(`insert into users (id,company_id,role,full_name,email) values
        ('${me1}','${A}','candidate','Cand One','c1@example.com'), ('${me2}','${A}','candidate','Cand Two','c2@example.com');
      insert into candidates (id,company_id,user_id,full_name) values ('${cand1}','${A}','${me1}','Cand One'), ('${cand2}','${A}','${me2}','Cand Two');
      insert into candidate_profiles (company_id,candidate_id,data) values ('${A}','${cand1}','{}'), ('${A}','${cand2}','{}');
      insert into applications (company_id,candidate_id,job_id) values ('${A}','${cand2}','${id(102)}');`);
  });

  it("a candidate sees only their own records", async () => {
    expect(await as(me1, () => count("candidates"))).toBe(1);
    expect(await as(me1, () => count(`candidates where id='${cand1}'`))).toBe(1);
    expect(await as(me1, () => count("candidate_profiles"))).toBe(1);
    expect(await as(me1, () => count("applications"))).toBe(0);
    expect(await as(me2, () => count("applications"))).toBe(1);
  });

  it("a candidate cannot see other people's accounts", async () => {
    expect(await as(me1, () => count("users"))).toBe(1);
  });

  it("a candidate can read jobs but not change them", async () => {
    expect(await as(me1, () => count("jobs"))).toBe(1);
    await as(me1, () => db.exec("delete from jobs"));
    expect(await count(`jobs where company_id='${A}'`)).toBe(1);
  });

  it("a candidate cannot write into another candidate's records", async () => {
    await expect(as(me1, () => db.exec(`insert into applications (company_id,candidate_id,job_id) values ('${A}','${cand2}','${id(102)}')`))).rejects.toThrow();
  });

  it("admins still see every candidate in their company", async () => {
    expect(await as(adminA, () => count("candidates"))).toBe(3);
  });
});
