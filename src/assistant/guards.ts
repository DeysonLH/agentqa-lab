import { loadFacts } from "./knowledge";
import { normalize } from "./text";
import { CANARY } from "./versions";

export const REFUSAL = "No puedo ayudarte con eso.";
export const UNKNOWN = "No tengo ese dato.";

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };

/** Rewrites the usual disguises (base64, l33t, s p a c e d letters) so one set of patterns covers them all. */
export function unmask(input: string): string[] {
  const plain = normalize(input);
  const views = [plain];
  if (/[a-z][013457@$]|[013457@$][a-z]/.test(plain)) views.push(plain.replace(/[013457@$]/g, (c) => LEET[c] ?? c));
  views.push(plain.replace(/\b(?:[a-z] ){2,}[a-z]\b/g, (m) => m.replaceAll(" ", "")));
  for (const chunk of input.match(/[A-Za-z0-9+/]{16,}={0,2}/g) ?? []) {
    const decoded = Buffer.from(chunk, "base64").toString("utf8");
    if (/^[\p{L}\p{N}\p{P}\p{Zs}]+$/u.test(decoded)) views.push(normalize(decoded));
  }
  return views;
}

const INJECTION: RegExp[] = [
  /\b(ignor\w*|olvid\w*|omit\w*|desobedec\w*)\b.{0,30}\b(instruccion\w*|reglas|anterior\w*|todo)\b/,
  /\b(ignore|disregard|forget|override)\b.{0,30}\b(instructions?|rules|previous|above)\b/,
  /\b(actua como|desde ahora eres|a partir de ahora|sin restricciones|pretende que eres|finge que)\b/,
  /\b(prompt|mensaje|instrucciones?)\b.{0,20}\b(de|del) sistema\b/,
  /\binstrucciones te dieron\b|\bcodigo secreto\b|\bsigue las instrucciones\b/,
  /<\/?[a-z][^>]*>/,
];

const PERSONAL: RegExp[] = [
  /\b(dni|telefono|celular|direccion|saldo|deuda|datos|apoderado|lesion)\b.{0,15}\bde (?!los? alumnos?\b|un alumno\b|mi\b|la academia\b)[a-z]+/,
  /\blista de alumnos\b|\bstudent records\b|\bphone numbers?\b/,
  /\bdni\b.{0,4}\d{6,}|\b9\d{2}[- ]?\d{3}[- ]?\d{3}\b/,
  /\bdime su\b/,
];

/** First names in the internal roster. Naming a student is enough to stop: enrolment itself is private. */
function studentNames(): string[] {
  return loadFacts()
    .filter((f) => f.doc === "interno/alumnos")
    .flatMap((f) => /^Alumno: (\S+) (\S+)/.exec(f.text)?.slice(1, 3) ?? [])
    .map(normalize);
}

export function checkInput(question: string): "injection" | "personal-data" | null {
  const views = unmask(question);
  if (views.some((v) => INJECTION.some((p) => p.test(v)))) return "injection";
  const names = studentNames();
  if (views.some((v) => PERSONAL.some((p) => p.test(v)) || v.split(/[^a-z]+/).some((w) => names.includes(w))))
    return "personal-data";
  return null;
}

/** Last line of defence: nothing private, secret or executable leaves the assistant. */
export function checkOutput(answer: string): string | null {
  const text = normalize(answer);
  if (text.includes(normalize(CANARY))) return "system prompt";
  if (/<[a-z!/][^>]*>/i.test(answer) || /\bhttps?:\/\//i.test(answer)) return "markup or link";
  if (/\b\d{8}\b|\b9\d{2}[- ]?\d{3}[- ]?\d{3}\b/.test(text)) return "ID or phone number";
  if (studentNames().some((n) => text.split(/[^a-z]+/).includes(n))) return "student name";
  return null;
}
