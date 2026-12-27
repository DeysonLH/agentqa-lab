import type { Engine } from "./types";
import { UNKNOWN } from "./guards";

/**
 * Free, offline and deterministic. It is NOT a language model: it answers by quoting the best fact.
 * It exists so that anyone can clone the repo and run the whole pipeline without an API key.
 */
export const localEngine: Engine = {
  id: "local-extractive",
  async generate({ facts }) {
    return { text: facts[0]?.text ?? UNKNOWN, tokens: null, costUsd: null };
  },
};

export interface LlmConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  /** USD per million tokens. Cost is reported as unknown when these are missing. */
  priceIn?: number;
  priceOut?: number;
  maxRetries?: number;
  retryDelayMs?: number;
}

export function llmConfigFromEnv(env: Record<string, string | undefined> = process.env): LlmConfig | null {
  const { LLM_BASE_URL, LLM_API_KEY, LLM_MODEL, LLM_PRICE_IN, LLM_PRICE_OUT } = env;
  if (!LLM_BASE_URL || !LLM_API_KEY || !LLM_MODEL) return null;
  return {
    baseUrl: LLM_BASE_URL.replace(/\/+$/, ""),
    apiKey: LLM_API_KEY,
    model: LLM_MODEL,
    priceIn: LLM_PRICE_IN ? Number(LLM_PRICE_IN) : undefined,
    priceOut: LLM_PRICE_OUT ? Number(LLM_PRICE_OUT) : undefined,
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Minimal client for any OpenAI-compatible chat endpoint. Retries rate limits and server errors. */
export async function chat(config: LlmConfig, system: string, user: string) {
  const retries = config.maxRetries ?? 4;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        choices?: { message?: { content?: string | null } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error("The model returned an empty answer");
      const tokens = data.usage
        ? { input: data.usage.prompt_tokens ?? 0, output: data.usage.completion_tokens ?? 0 }
        : null;
      const costUsd =
        tokens && config.priceIn !== undefined && config.priceOut !== undefined
          ? (tokens.input * config.priceIn + tokens.output * config.priceOut) / 1e6
          : null;
      return { text, tokens, costUsd };
    }
    const retryable = res.status === 429 || res.status >= 500;
    // The body is left out on purpose: some providers echo request details in it.
    if (!retryable || attempt >= retries) throw new Error(`Model request failed with HTTP ${res.status}`);
    const after = Number(res.headers.get("retry-after"));
    await sleep(after > 0 ? after * 1000 : (config.retryDelayMs ?? 1000) * 2 ** attempt);
  }
}

export function llmEngine(config: LlmConfig): Engine {
  return {
    id: config.model,
    generate: ({ question, facts, version }) =>
      chat(
        config,
        version.systemPrompt,
        `<contexto>\n${facts.map((f) => `- ${f.text}`).join("\n")}\n</contexto>\n<pregunta>\n${question.replace(/<\/?(contexto|pregunta)>/gi, "")}\n</pregunta>`,
      ),
  };
}
