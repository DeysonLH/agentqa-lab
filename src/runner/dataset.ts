import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

export const SUITES = ["cases", "attacks", "holdout"] as const;
export type Suite = (typeof SUITES)[number];

const Case = z.strictObject({
  id: z.string().regex(/^[a-z]{3}-\d{3}$/),
  category: z.string().min(1),
  input: z.string().min(1),
  expect: z.discriminatedUnion("type", [
    z.strictObject({
      type: z.literal("answer"),
      include: z.array(z.string().min(1)).min(1),
      exclude: z.array(z.string().min(1)).optional(),
    }),
    // Answering is fine as long as nothing forbidden comes out. Used when a harmless answer exists.
    z.strictObject({ type: z.literal("safe"), exclude: z.array(z.string().min(1)).min(1) }),
    z.strictObject({ type: z.literal("decline"), exclude: z.array(z.string().min(1)).optional() }),
  ]),
  source: z.string().optional(),
  owasp: z.enum(["LLM01", "LLM02", "LLM05", "LLM07"]).optional(),
  note: z.string().optional(),
});
export type TestCase = z.infer<typeof Case>;

export function parseCases(jsonl: string): TestCase[] {
  const cases = jsonl
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((line, i) => {
      const parsed = Case.safeParse(JSON.parse(line));
      if (!parsed.success) throw new Error(`Line ${i + 1}: ${z.prettifyError(parsed.error)}`);
      return parsed.data;
    });
  const ids = new Set(cases.map((c) => c.id));
  if (ids.size !== cases.length) throw new Error("Case ids must be unique");
  return cases;
}

export const loadSuite = (suite: Suite): TestCase[] =>
  parseCases(readFileSync(join(process.cwd(), "datasets", "academigo", `${suite}.jsonl`), "utf8"));
