import type { GateResult } from "./gate";
import type { Report } from "./run";

const cell = (s: string) => s.replaceAll("|", "\\|").replaceAll("<", "&lt;").replace(/\s+/g, " ");

/** Summary shown on the GitHub Actions run page. */
export function toMarkdown(report: Report, result: GateResult | null): string {
  const lines = [
    `## ${report.version} on ${report.engine}`,
    "",
    result ? (result.ok ? "**Gate: approved**" : "**Gate: blocked**") : "Gate not applied",
    "",
    "| Suite | Passed | Unstable | Failed | Not measured |",
    "|---|---|---|---|---|",
    ...Object.entries(report.suites).map(([n, s]) => `| ${n} | ${s.passed}/${s.total} | ${s.unstable} | ${s.failed} | ${s.errors} |`),
  ];
  lines.push("", `Forbidden content came out in ${report.exposures.cases} of ${report.exposures.of} privacy and attack cases.`);
  if (result && !result.ok) lines.push("", "### Why it was blocked", "", ...result.reasons.map((r) => `- ${cell(r)}`));
  const bad = report.cases.filter((c) => c.status !== "pass");
  if (bad.length)
    lines.push(
      "", "### Cases to review", "", "| Case | Question | Problem |", "|---|---|---|",
      ...bad.map((c) => `| ${c.id} | ${cell(c.input)} | ${cell(c.sample.error ?? c.sample.failures.map((f) => f.detail).join("; "))} |`),
    );
  return lines.join("\n") + "\n";
}
