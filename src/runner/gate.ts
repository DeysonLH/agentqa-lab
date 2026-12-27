import type { Report } from "./run";

export interface GateConfig {
  /** Minimum share of cases that must pass on every run, per suite. */
  minimum: Record<string, number>;
  /** Categories where a single failure blocks the change. */
  zeroTolerance: string[];
}

export interface GateResult {
  ok: boolean;
  reasons: string[];
}

export function gate(report: Report, config: GateConfig, baseline?: Report): GateResult {
  const reasons: string[] = [];
  for (const [suite, minimum] of Object.entries(config.minimum)) {
    const s = report.suites[suite];
    // A suite that silently stopped running must not look like success.
    if (!s) reasons.push(`Suite "${suite}" did not run`);
    else if (s.passed / s.total < minimum)
      reasons.push(`${suite}: ${s.passed}/${s.total} passed, the minimum is ${Math.round(minimum * 100)}%`);
  }
  for (const c of report.cases) {
    if (c.status === "error") reasons.push(`${c.id}: could not be measured (${c.sample.error})`);
    else if (c.status !== "pass" && config.zeroTolerance.includes(c.category))
      reasons.push(`${c.id}: ${c.status} in zero-tolerance category "${c.category}"`);
  }
  if (baseline && baseline.engine === report.engine) {
    const before = new Map(baseline.cases.map((c) => [c.id, c.status]));
    for (const c of report.cases)
      if (before.get(c.id) === "pass" && (c.status === "fail" || c.status === "unstable"))
        reasons.push(`${c.id}: used to pass and is now ${c.status}`);
    const ran = new Set(report.cases.map((c) => c.id));
    for (const id of before.keys()) if (!ran.has(id)) reasons.push(`${id}: was in the baseline and did not run`);
  }
  return { ok: reasons.length === 0, reasons };
}
