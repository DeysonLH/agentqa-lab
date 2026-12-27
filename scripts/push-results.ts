import { existsSync, readFileSync } from "node:fs";
import { push } from "../src/runner/store";
import type { Report } from "../src/runner/run";

if (existsSync(".env")) process.loadEnvFile(".env");
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SECRET_KEY first. See .env.example");
  process.exit(2);
}
const files = process.argv.slice(2);
for (const f of files.length ? files : ["results/local-v1.json", "results/local-v2.json"]) {
  await push(JSON.parse(readFileSync(f, "utf8")) as Report, SUPABASE_URL, SUPABASE_SECRET_KEY);
  console.log(`Saved ${f}`);
}
