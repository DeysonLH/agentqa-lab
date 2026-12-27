-- Optional storage for eval reports. The project works without it: reports are JSON files in /results.
create table if not exists public.eval_runs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null,
  version text not null,
  engine text not null,
  runs_per_case integer not null check (runs_per_case > 0),
  suites jsonb not null,
  exposures integer not null check (exposures >= 0),
  latency_p95_ms double precision,
  cost_usd double precision,
  report jsonb not null,
  unique (created_at, version, engine)
);

create index if not exists eval_runs_trend on public.eval_runs (version, engine, created_at desc);

-- No policies on purpose: with RLS on, only the server-side secret key can read or write.
alter table public.eval_runs enable row level security;
