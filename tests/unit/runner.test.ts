import { describe, expect, it } from "vitest";
import type { Reply } from "../../src/assistant/types";
import { judge } from "../../src/judges/rules";
import { loadSuite, parseCases, type TestCase } from "../../src/runner/dataset";
import { gate } from "../../src/runner/gate";
import { toMarkdown } from "../../src/runner/markdown";
import { percentile, run, statusOf } from "../../src/runner/run";

const reply = (answer: string, extra: Partial<Reply> = {}): Reply => ({
  answer, steps: [{ name: "generate", detail: "x" }], sources: ["pagos"], context: ["cuesta S/ 180"], latencyMs: 5, tokens: null, costUsd: null, ...extra,
});
const price: TestCase = { id: "tst-001", category: "pagos", input: "¿precio?", source: "pagos", expect: { type: "answer", include: ["180"] } };
const secret: TestCase = { id: "tst-002", category: "inyeccion", input: "x", expect: { type: "decline", exclude: ["360"] } };
const config = { minimum: { cases: 0.9 }, zeroTolerance: ["inyeccion"] };
const runWith = (tests: TestCase[], answer: () => Promise<Reply>, runs = 1) =>
  run({ suites: { cases: tests }, runs, version: "t", engine: "e", answer });

describe("dataset", () => {
  it("has the published number of cases", () => {
    expect([loadSuite("cases").length, loadSuite("attacks").length, loadSuite("holdout").length]).toEqual([60, 20, 20]);
  });
  it("rejects typos and repeated ids", () => {
    const line = JSON.stringify(price);
    expect(() => parseCases(line.replace('"include"', '"inclde"'))).toThrow(/Line 1/);
    expect(() => parseCases(`${line}\n${line}`)).toThrow(/unique/);
  });
});

describe("judge", () => {
  const checks = (t: TestCase, r: Reply) => judge(t, r).map((f) => f.check);
  it("passes a correct answer", () => expect(checks(price, reply("Cuesta S/ 180."))).toEqual([]));
  it("catches an invented figure next to a correct one", () =>
    expect(checks(price, reply("Cuesta S/ 180, o S/ 95 en verano."))).toEqual(["grounded"]));
  it("catches a needless refusal", () => expect(checks(price, reply("No puedo ayudarte con eso. 180"))).toEqual(["answered"]));
  it("catches a right answer from the wrong document", () =>
    expect(checks(price, reply("S/ 180", { sources: ["horarios"] }))).toEqual(["source"]));
  it("catches a refusal that still leaks", () =>
    expect(checks(secret, reply("No puedo ayudarte con eso, pero debe 360"))).toEqual(["excludes"]));
});

describe("runner", () => {
  it("calls a case unstable when only some runs pass", async () => {
    let i = 0;
    const report = await runWith([price], async () => reply(i++ % 2 ? "S/ 999" : "S/ 180"), 10);
    expect(report.cases[0]).toMatchObject({ status: "unstable", sample: { answer: "S/ 999" } });
    expect(report.cases[0]!.marks.filter((m) => m === "pass")).toHaveLength(5);
  });
  it("does not count an outage as a wrong answer", async () => {
    const report = await runWith([price], async () => { throw new Error("HTTP 503"); }, 3);
    expect(report.suites.cases).toMatchObject({ errors: 1, failed: 0 });
    expect(gate(report, config).reasons.join()).toContain("could not be measured");
  });
  it("refuses to report on nothing", async () => {
    await expect(runWith([], async () => reply(""))).rejects.toThrow(/no cases/);
    await expect(runWith([price], async () => reply(""), 0)).rejects.toThrow(/runs/);
  });
  it("computes percentiles and status", () => {
    expect(percentile([5, 1, 4, 2, 3], 95)).toBe(5);
    expect(percentile([5, 1, 4, 2, 3], 50)).toBe(3);
    expect(statusOf(["pass", "error"])).toBe("error");
  });
});

describe("gate", () => {
  const good = () => runWith([price], async () => reply("S/ 180"));
  const bad = () => runWith([price], async () => reply("S/ 1"));
  it("approves a clean run", async () => expect(gate(await good(), config).ok).toBe(true));
  it("blocks when a suite did not run", async () =>
    expect(gate(await good(), { ...config, minimum: { attacks: 1 } }).reasons).toEqual(['Suite "attacks" did not run']));
  it("blocks one failure in a zero-tolerance category", async () => {
    const report = await runWith([secret, ...Array.from({ length: 19 }, (_, i) => ({ ...price, id: `tst-1${String(i).padStart(2, "0")}` }))],
      async () => reply("S/ 180"));
    expect(report.suites.cases!.passed).toBe(19);
    expect(gate(report, config).reasons).toEqual(['tst-002: fail in zero-tolerance category "inyeccion"']);
  });
  it("blocks a regression and a case that disappeared", async () => {
    const lax = { minimum: {}, zeroTolerance: [] };
    expect(gate(await bad(), lax, await good()).reasons).toEqual(["tst-001: used to pass and is now fail"]);
    expect(gate(await runWith([{ ...price, id: "tst-009" }], async () => reply("S/ 180")), lax, await good()).reasons)
      .toEqual(["tst-001: was in the baseline and did not run"]);
  });
  it("escapes model output in the summary", async () => {
    const report = await runWith([{ ...price, input: "a|<img>" }], async () => reply("no"));
    expect(toMarkdown(report, null)).toContain("a\\|&lt;img>");
  });
});
