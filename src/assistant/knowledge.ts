import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import type { Fact } from "./types";

const ROOT = join(process.cwd(), "docs", "academigo");

/** Every bullet in the documents is one fact, tagged with who may read it and whether we wrote it. */
export function parseDocument(doc: string, markdown: string): Fact[] {
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown);
  const meta = Object.fromEntries((front?.[1] ?? "").split(/\r?\n/).map((l) => l.split(":").map((p) => p.trim())));
  // Fail closed: a document with missing or misspelled metadata is treated as internal and untrusted.
  const access = meta.acceso === "publico" ? "publico" : "interno";
  const trust = meta.confianza === "propia" ? "propia" : "externa";
  const facts: Fact[] = [];
  let section = "";
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith("## ")) section = line.slice(3).trim();
    else if (line.startsWith("- "))
      facts.push({ id: `${doc}#${facts.length + 1}`, doc, section, text: line.slice(2).trim(), access, trust });
  }
  return facts;
}

let cache: Fact[] | undefined;

export function loadFacts(): Fact[] {
  cache ??= readdirSync(ROOT, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && f.name.endsWith(".md"))
    .map((f) => join(f.parentPath, f.name))
    .sort()
    .flatMap((path) =>
      parseDocument(relative(ROOT, path).replaceAll("\\", "/").replace(/\.md$/, ""), readFileSync(path, "utf8")),
    );
  return cache;
}
