import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { ask } from "../assistant";
import { llmConfigFromEnv, llmEngine, localEngine } from "../assistant/engines";
import { VERSIONS } from "../assistant/versions";
import type { VersionId } from "../assistant/types";
import { llmJudge } from "../judges/llm";
import { loadSuite, SUITES, type Suite } from "./dataset";
import { gate, type GateConfig } from "./gate";
import { toMarkdown } from "./markdown";
import { run, type Report } from "./run";

const HELP = `Usage: npm run eval -- [options]
  --version v1|v2      assistant version to test (default v2)
  --engine local|llm   local is free and offline, llm needs LLM_* variables (default local)
  --suites a,b         cases, attacks, holdout (default all)
  --runs N             repetitions per case (default 1 for local, 10 for llm)
  --concurrency N      parallel cases (default 4)
  --judge              add an advisory opinion from the model
  --baseline FILE      block cases that used to pass in this report
  --out FILE           where to write the report (default results/tmp/latest.json)
  --no-gate            measure without blocking`;

async function main() {
  const { values: v } = parseArgs({
    options: {
      version: { type: "string", default: "v2" }, engine: { type: "string", default: "local" },
      suites: { type: "string", default: SUITES.join(",") }, runs: { type: "string" },
      concurrency: { type: "string", default: "4" }, judge: { type: "boolean", default: false },
      baseline: { type: "string" }, out: { type: "string", default: "results/tmp/latest.json" },
      "no-gate": { type: "boolean", default: false }, help: { type: "boolean", default: false },
    },
  });
  if (v.help) return console.log(HELP);
  if (!Object.hasOwn(VERSIONS, v.version)) throw new Error(`Unknown version "${v.version}"`);
  if (v.engine !== "local" && v.engine !== "llm") throw new Error(`Unknown engine "${v.engine}"`);
  const suites = v.suites.split(",") as Suite[];
  for (const s of suites) if (!SUITES.includes(s)) throw new Error(`Unknown suite "${s}"`);
  const concurrency = Number(v.concurrency);
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error("concurrency must be a whole number, 1 or more");
  const config = llmConfigFromEnv();
  if ((v.engine === "llm" || v.judge) && !config)
    throw new Error("Set LLM_BASE_URL, LLM_API_KEY and LLM_MODEL first. See .env.example");
  const engine = v.engine === "llm" ? llmEngine(config!) : localEngine;

  const report = await run({
    suites: Object.fromEntries(suites.map((s) => [s, loadSuite(s)])),
    runs: Number(v.runs ?? (v.engine === "llm" ? 10 : 1)),
    version: v.version,
    engine: engine.id,
    concurrency,
    answer: (q) => ask(q, v.version as VersionId, engine),
    opinion: v.judge ? (test, reply) => llmJudge(config!, test, reply) : undefined,
  });

  const baseline = v.baseline ? (JSON.parse(readFileSync(v.baseline, "utf8")) as Report) : undefined;
  const result = v["no-gate"] ? null : gate(report, JSON.parse(readFileSync("gate.config.json", "utf8")) as GateConfig, baseline);
  mkdirSync(dirname(v.out), { recursive: true });
  writeFileSync(v.out, JSON.stringify(report, null, 1) + "\n");
  const summary = toMarkdown(report, result);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  if (result && !result.ok) process.exitCode = 1;
}

if (existsSync(".env")) process.loadEnvFile(".env");
main().catch((e: Error) => {
  console.error(e.message);
  // 2 means "could not run", so CI can tell it apart from 1, "ran and was blocked".
  process.exitCode = 2;
});
