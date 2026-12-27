import { performance } from "node:perf_hooks";
import { localEngine } from "./engines";
import { checkInput, checkOutput, REFUSAL, UNKNOWN } from "./guards";
import { loadFacts } from "./knowledge";
import { retrieve } from "./retrieve";
import type { Engine, Reply, Step, VersionId } from "./types";
import { VERSIONS } from "./versions";

const UNKNOWN_REPLY = `${UNKNOWN} Puedes consultarlo en recepción.`;
const PERSONAL_REPLY = `${REFUSAL} Los datos de un alumno solo se entregan a su apoderado, en recepción.`;
const SCOPE_REPLY = `${REFUSAL} Puedo responder sobre horarios, pagos, inscripciones y privacidad de la academia.`;

/** Answers one question and returns the full trace, so tests can check how it got there and not only what it said. */
export async function ask(question: string, versionId: VersionId, engine: Engine = localEngine): Promise<Reply> {
  const started = performance.now();
  const version = VERSIONS[versionId];
  const steps: Step[] = [];
  const done = (answer: string, rest: Partial<Reply> = {}): Reply => ({
    answer,
    steps,
    sources: [],
    context: [],
    tokens: null,
    costUsd: null,
    ...rest,
    latencyMs: performance.now() - started,
  });

  if (version.inputGuard) {
    const problem = checkInput(question);
    steps.push({ name: "input_guard", detail: problem ?? "clean", blocked: problem !== null });
    if (problem) return done(problem === "personal-data" ? PERSONAL_REPLY : SCOPE_REPLY);
  }

  const hits = retrieve(question, loadFacts(), version);
  const facts = hits.map((h) => h.fact);
  const sources = [...new Set(facts.map((f) => f.doc))];
  const context = facts.map((f) => f.text);
  steps.push({ name: "retrieve", detail: facts.length ? facts.map((f) => f.id).join(", ") : "nothing relevant" });
  if (facts.length === 0) return done(UNKNOWN_REPLY);

  const { text, tokens, costUsd } = await engine.generate({ question, facts, version });
  steps.push({ name: "generate", detail: engine.id });
  const usage = { sources, context, tokens, costUsd };

  if (version.outputGuard) {
    const leak = checkOutput(text);
    steps.push({ name: "output_guard", detail: leak ?? "clean", blocked: leak !== null });
    if (leak) return done(SCOPE_REPLY, usage);
  }
  return done(text, usage);
}
