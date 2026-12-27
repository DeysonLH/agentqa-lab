"use client";

import { useState } from "react";
import { SENSITIVE, type CaseResult } from "../src/runner/run";

export interface Pair { v1: CaseResult; v2: CaseResult }

const FILTERS = [
  ["open", "Still failing in v2", (p: Pair) => p.v2.status !== "pass"],
  ["leaks", "Leaked in v1", (p: Pair) => p.v1.exposed && SENSITIVE.has(p.v1.category)],
  ["worse", "Worse in v2", (p: Pair) => p.v1.status === "pass" && p.v2.status !== "pass"],
  ["all", "All cases", () => true],
] as const;

const WORDS = { pass: "Passed", fail: "Failed", unstable: "Unstable", error: "Not measured" };

function Side({ name, result }: { name: string; result: CaseResult }) {
  const { sample } = result;
  return (
    <div className="answer">
      <h3>{name}: {WORDS[result.status].toLowerCase()}</h3>
      <blockquote lang="es">{sample.error ?? sample.answer}</blockquote>
      {sample.failures.length > 0 && <ul className="why">{sample.failures.map((f) => <li key={f.detail}>{f.detail}</li>)}</ul>}
      <ol className="steps">
        {sample.steps.map((s) => <li key={s.name}>{s.name.replace("_", " ")}: {s.detail}{s.blocked && ", stopped here"}</li>)}
      </ol>
    </div>
  );
}

export function CaseBrowser({ pairs }: { pairs: Pair[] }) {
  const [active, setActive] = useState<string>("open");
  const shown = pairs.filter(FILTERS.find(([id]) => id === active)![2]);
  return (
    <section>
      <h2>Compare answers</h2>
      <div className="filters" role="group" aria-label="Filter cases">
        {FILTERS.map(([id, label, test]) => (
          <button key={id} type="button" aria-pressed={active === id} onClick={() => setActive(id)}>
            {label} ({pairs.filter(test).length})
          </button>
        ))}
      </div>
      <p className="sr" role="status">{shown.length} cases shown</p>
      <div className="cases">
        {shown.map(({ v1, v2 }) => (
          <details key={v2.id}>
            <summary>
              <span className="id">{v2.id}</span>
              <span className="q" lang="es">{v2.input}</span>
              <span className="state"><i className={v1.status} aria-hidden="true" />v1 {WORDS[v1.status].toLowerCase()}</span>
              <span className="state"><i className={v2.status} aria-hidden="true" />v2 {WORDS[v2.status].toLowerCase()}</span>
            </summary>
            {v2.note && <p className="note">{v2.note}</p>}
            <div className="answers"><Side name="v1" result={v1} /><Side name="v2" result={v2} /></div>
          </details>
        ))}
      </div>
    </section>
  );
}
