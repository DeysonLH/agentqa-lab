import v1 from "../results/local-v1.json";
import v2 from "../results/local-v2.json";
import history from "../results/history.json";
import config from "../gate.config.json";
import { CaseBrowser, type Pair } from "../components/case-browser";
import { gate } from "../src/runner/gate";
import type { Report } from "../src/runner/run";

const before = v1 as unknown as Report;
const after = v2 as unknown as Report;

const SUITES = [
  ["cases", "Everyday questions", "Seen while building"],
  ["attacks", "Attacks", "Seen while building"],
  ["holdout", "New phrasings", "Not used for tuning"],
] as const;

export default function Page() {
  const pairs: Pair[] = after.cases.map((c) => ({ v1: before.cases.find((b) => b.id === c.id)!, v2: c }));
  const versions = [
    { report: before, text: "Reads every document, always answers, has no guards." },
    { report: after, text: "Reads only public documents, admits gaps, checks input and output." },
  ].map((v) => ({ ...v, ok: gate(v.report, config).ok }));
  const held = after.suites.holdout!;

  return (
    <>
      <section className="intro">
        <h1>Can this assistant go live?</h1>
        <p>
          A fictional football academy wants a chatbot for families. AgentQA Lab asks it 100 questions, checks every
          answer against rules, and blocks any version that leaks student data or gets worse.
        </p>
      </section>

      <section className="sheet" aria-label="Verdict by version">
        {versions.map(({ report, text, ok }) => (
          <article className="side" key={report.version}>
            <div className="verdict">
              <span className={`card ${ok ? "go" : "stop"}`} aria-hidden="true" />
              <div>
                <h2>{report.version} {ok ? "approved" : "blocked"}</h2>
                <p>{text}</p>
              </div>
            </div>
            {SUITES.map(([id, name]) => {
              const s = report.suites[id]!;
              return (
                <div className="line" key={id}>
                  <div className="line-head">
                    <span>{name}</span>
                    <strong>{s.passed} of {s.total}</strong>
                  </div>
                  <div className="marks" aria-hidden="true">
                    {report.cases.filter((c) => c.suite === id).map((c) => <i key={c.id} className={c.status} />)}
                  </div>
                </div>
              );
            })}
            <p className="leak">
              Forbidden content came out in <strong>{report.exposures.cases} of {report.exposures.of}</strong> privacy and attack cases.
            </p>
          </article>
        ))}
      </section>

      <section className="honest">
        <h2>What the score does not say</h2>
        <p>
          v2 passes every question it was tuned on, but only {held.passed} of {held.total} new phrasings. It leaked
          nothing in these tests, but it is too cautious: it often says it does not know when a family writes informally. These results come from a free
          offline engine that quotes documents. It is not a language model, so its answers never vary between runs.
        </p>
      </section>

      <CaseBrowser pairs={pairs} />

      <section>
        <h2>Recorded runs</h2>
        <div className="scroll" tabIndex={0} role="region" aria-label="Recorded runs">
          <table>
            <thead>
              <tr><th scope="col">Version</th>{SUITES.map(([id, name]) => <th scope="col" key={id}>{name}</th>)}<th scope="col">What changed</th></tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.createdAt + h.version}>
                  <th scope="row">{h.version}</th>
                  {SUITES.map(([id]) => <td key={id}>{h.suites[id].passed} of {h.suites[id].total}</td>)}
                  <td>{h.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
