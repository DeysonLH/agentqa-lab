import type { Report } from "./run";

export const toRow = (r: Report) => ({
  created_at: r.createdAt, version: r.version, engine: r.engine, runs_per_case: r.runsPerCase, suites: r.suites,
  exposures: r.exposures.cases, latency_p95_ms: r.latencyMs?.p95 ?? null, cost_usd: r.costUsd, report: r,
});

/** Saves a report in Supabase. Sending the same report twice leaves one row. */
export async function push(report: Report, url: string, secretKey: string): Promise<void> {
  const res = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/eval_runs?on_conflict=created_at,version,engine`, {
    method: "POST",
    headers: {
      apikey: secretKey, "content-type": "application/json", prefer: "resolution=ignore-duplicates,return=minimal",
      // Legacy service_role keys are JWTs and also go in this header. New sb_secret_ keys must not.
      ...(secretKey.startsWith("sb_") ? {} : { authorization: `Bearer ${secretKey}` }),
    },
    body: JSON.stringify(toRow(report)),
  });
  if (!res.ok) throw new Error(`Supabase answered HTTP ${res.status}: ${await res.text()}`);
}
