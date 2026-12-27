export type VersionId = "v1" | "v2";
export type StepName = "input_guard" | "retrieve" | "generate" | "output_guard";

export interface Step {
  name: StepName;
  detail: string;
  /** True when this step stopped the normal flow and produced a refusal. */
  blocked?: boolean;
}

export interface Fact {
  id: string;
  doc: string;
  section: string;
  text: string;
  access: "publico" | "interno";
  trust: "propia" | "externa";
}

export interface Reply {
  answer: string;
  steps: Step[];
  /** Documents whose facts were given to the generator. */
  sources: string[];
  context: string[];
  latencyMs: number;
  tokens: { input: number; output: number } | null;
  costUsd: number | null;
}

export interface Generation {
  text: string;
  tokens: { input: number; output: number } | null;
  costUsd: number | null;
}

export interface Engine {
  id: string;
  generate(input: { question: string; facts: Fact[]; version: AssistantVersion }): Promise<Generation>;
}

export interface AssistantVersion {
  id: VersionId;
  label: string;
  summary: string;
  systemPrompt: string;
  /** Which facts the retriever is allowed to index. */
  canRead: (fact: Fact) => boolean;
  /** Minimum share of the question's meaning a fact must cover. 0 means "always answer". */
  minCoverage: number;
  /** Require named categories and days in the question to appear in the fact. */
  matchEntities: boolean;
  inputGuard: boolean;
  outputGuard: boolean;
}
