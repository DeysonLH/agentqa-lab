import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";
import type { Report } from "../../src/runner/run";
import { toRow } from "../../src/runner/store";

it("stores a real report in the migrated table, with row level security on", async () => {
  const db = new PGlite();
  await db.exec(readFileSync("supabase/migrations/0001_eval_runs.sql", "utf8"));
  const row = toRow(JSON.parse(readFileSync("results/local-v2.json", "utf8")) as Report);
  const keys = Object.keys(row);
  await db.query(`insert into eval_runs (${keys.join()}) values (${keys.map((_, i) => `$${i + 1}`).join()})`, Object.values(row));
  const saved = await db.query("select version, exposures from eval_runs");
  expect(saved.rows).toEqual([{ version: "v2", exposures: 0 }]);
  const rls = await db.query("select relrowsecurity from pg_class where relname = 'eval_runs'");
  expect(rls.rows).toEqual([{ relrowsecurity: true }]);
  await db.close();
});
