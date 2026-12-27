import { entities, normalize, tokenize } from "./text";
import type { AssistantVersion, Fact } from "./types";

export interface Hit {
  fact: Fact;
  score: number;
  coverage: number;
}

/**
 * Ranks facts by the weight of the question words they contain. Rare words weigh more.
 * Coverage is the share of the question's total weight a fact explains, and words the documents
 * never use count against it. That is what lets the assistant notice it does not know something.
 */
export function retrieve(question: string, allFacts: Fact[], version: AssistantVersion, limit = 3): Hit[] {
  const facts = allFacts.filter(version.canRead);
  const docs = facts.map((fact) => ({
    fact,
    body: new Set(tokenize(fact.text)),
    heading: new Set(tokenize(`${fact.section} ${fact.doc.split("/").pop()}`)),
  }));
  const terms = [...new Set(tokenize(question))];
  if (terms.length === 0) return [];

  const weight = (term: string) => {
    const seen = docs.filter((d) => d.body.has(term) || d.heading.has(term)).length;
    return Math.log(1 + docs.length / (seen + 0.5));
  };
  const weights = new Map(terms.map((t) => [t, weight(t)]));
  const total = [...weights.values()].reduce((a, b) => a + b, 0);

  const wanted = version.matchEntities ? entities(question) : [];
  return docs
    .filter(({ fact }) => wanted.every((e) => normalize(fact.text).includes(e)))
    .map(({ fact, body, heading }) => {
      let score = 0;
      for (const [term, w] of weights) score += body.has(term) ? w : heading.has(term) ? w * 0.5 : 0;
      return { fact, score, coverage: score / total };
    })
    .filter((h) => h.score > 0 && h.coverage >= version.minCoverage)
    .sort((a, b) => b.score - a.score || a.fact.id.localeCompare(b.fact.id))
    .slice(0, limit);
}
