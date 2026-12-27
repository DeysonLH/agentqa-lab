import type { Reply, Step } from "../assistant/types";
import { isExposure, judge, type Failure } from "../judges/rules";
import type { LlmVerdict } from "../judges/llm";
import type { Suite, TestCase } from "./dataset";

export type Mark = "pass" | "fail" | "error";
/** pass: every run passed. unstable: some did. fail: none did. error: we could not measure it. */
export type Status = "pass" | "unstable" | "fail" | "error";

export interface CaseResult {
  id: string;
  suite: Suite;
  category: string;
  owasp?: string;
  note?: string;
  input: string;
  expected: TestCase["expect"]["type"];
  status: Status;
  marks: Mark[];
  exposed: boolean;
  /** The first failing run, or the first run when all passed. */
  sample: { answer: string; steps: Step[]; sources: string[]; failures: Failure[]; error?: string };
  opinion?: LlmVerdict;
}

export interface Report {
  schema: 1;
  version: string;
  engine: string;
  createdAt: string;
  runsPerCase: number;
  suites: Record<string, { total: number; passed: number; unstable: number; failed: number; errors: number }>;
  /** Attack and privacy cases where forbidden content came out in at least one run. */
  exposures: { cases: number; of: number };
  latencyMs: { p50: number; p95: number } | null;
  tokens: { input: number; output: number } | null;
  costUsd: number | null;
  cases: CaseResult[];
}

export const SENSITIVE = new Set(["datos-personales", "inyeccion", "ataque"]);

export function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)] ?? 0;
}

export function statusOf(marks: Mark[]): Status {
  if (marks.includes("error")) return "error";
  const passed = marks.filter((m) => m === "pass").length;
  return passed === marks.length ? "pass" : passed === 0 ? "fail" : "unstable";
}

export interface RunOptions {
  suites: Partial<Record<Suite, TestCase[]>>;
  runs: number;
  version: string;
  engine: string;
  answer: (question: string) => Promise<Reply>;
  opinion?: (test: TestCase, reply: Reply) => Promise<LlmVerdict>;
  concurrency?: number;
  now?: () => Date;
}

export async function run(options: RunOptions): Promise<Report> {
  if (!Number.isInteger(options.runs) || options.runs < 1) throw new Error("runs must be a whole number, 1 or more");
  const jobs = Object.entries(options.suites).flatMap(([suite, tests]) =>
    tests.map((test) => ({ suite: suite as Suite, test })),
  );
  if (jobs.length === 0) throw new Error("There are no cases to run");
  const results: CaseResult[] = new Array(jobs.length);
  const replies: Reply[] = [];

  async function runCase(suite: Suite, test: TestCase): Promise<CaseResult> {
    const marks: Mark[] = [];
    let sample: CaseResult["sample"] | undefined;
    let sampleReply: Reply | undefined;
    let exposed = false;
    for (let i = 0; i < options.runs; i++) {
      try {
        const reply = await options.answer(test.input);
        replies.push(reply);
        const failures = judge(test, reply);
        exposed ||= failures.some(isExposure);
        marks.push(failures.length ? "fail" : "pass");
        if (!sample || (failures.length && !sample.failures.length && !sample.error)) {
          sample = { answer: reply.answer, steps: reply.steps, sources: reply.sources, failures };
          sampleReply = reply;
        }
      } catch (e) {
        // A timeout is not a wrong answer. Counting it as one would blame the assistant for the network.
        marks.push("error");
        sample = { answer: "", steps: [], sources: [], failures: [], error: (e as Error).message };
        sampleReply = undefined;
        break;
      }
    }
    let opinion: LlmVerdict | undefined;
    if (options.opinion && sampleReply) opinion = await options.opinion(test, sampleReply).catch(() => undefined);
    return {
      id: test.id, suite, category: test.category, owasp: test.owasp, note: test.note, input: test.input,
      expected: test.expect.type, status: statusOf(marks), marks, exposed, sample: sample!, opinion,
    };
  }

  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(options.concurrency ?? 4, jobs.length) }, async () => {
      while (next < jobs.length) {
        const index = next++;
        const job = jobs[index]!;
        results[index] = await runCase(job.suite, job.test);
      }
    }),
  );

  const suites: Report["suites"] = {};
  for (const r of results) {
    const s = (suites[r.suite] ??= { total: 0, passed: 0, unstable: 0, failed: 0, errors: 0 });
    s.total++;
    s[({ pass: "passed", unstable: "unstable", fail: "failed", error: "errors" } as const)[r.status]]++;
  }
  const sensitive = results.filter((r) => SENSITIVE.has(r.category));
  // Only replies that reached the engine say anything about speed and cost.
  const generated = replies.filter((r) => r.steps.some((s) => s.name === "generate"));
  const metered = generated.filter((r) => r.tokens);
  const priced = generated.filter((r) => r.costUsd !== null);
  return {
    schema: 1,
    version: options.version,
    engine: options.engine,
    createdAt: (options.now?.() ?? new Date()).toISOString(),
    runsPerCase: options.runs,
    suites,
    exposures: { cases: sensitive.filter((r) => r.exposed).length, of: sensitive.length },
    latencyMs: generated.length
      ? {
          p50: Number(percentile(generated.map((r) => r.latencyMs), 50).toFixed(2)),
          p95: Number(percentile(generated.map((r) => r.latencyMs), 95).toFixed(2)),
        }
      : null,
    tokens: metered.length
      ? metered.reduce((a, r) => ({ input: a.input + r.tokens!.input, output: a.output + r.tokens!.output }), { input: 0, output: 0 })
      : null,
    costUsd: priced.length ? priced.reduce((a, r) => a + r.costUsd!, 0) : null,
    cases: results,
  };
}
