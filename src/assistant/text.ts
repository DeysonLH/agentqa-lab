/** Spanish text helpers shared by the assistant and the judges. */

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\bsub[\s-]?(\d{1,2})\b/g, "sub-$1")
    .replace(/\s+/g, " ")
    .trim();
}

const STOPWORDS = new Set(
  `a al ante asi aun con cual cuales cuando cuanta cuantas cuanto cuantos de del desde donde e el ella en es esa ese
  esta este estan estoy favor fue ha hacer hacen han hasta hay la las le les lo los mas me mi mis muy ni no nos o para
  pero por porque puede pueden puedo que quien quiero se ser si sin sobre son soy su sus te tengo tiene tienen tu tus un
  una uno unas unos va y ya necesito verdad cada cualquier hijo hija hijos dime dame pasa`.split(/\s+/),
);

/** Words families use, mapped to the word the documents use. */
const SYNONYMS: Record<string, string> = {
  costo: "cuesta", costar: "cuesta", precio: "cuesta", vale: "cuesta", valor: "cuesta", tarifa: "cuesta",
  hora: "horario", horas: "horario", dias: "horario", clases: "entrenamiento",
  mes: "mensualidad", mensual: "mensualidad", papeles: "documentos", edad: "anos",
  cobran: "cobra", lesiono: "lesion", devuelvan: "devoluciones", dinero: "dinero", faltas: "falta", falto: "falta",
  inscribir: "inscripcion", matricularse: "inscripcion", imagenes: "fotos",
};

export function stem(word: string): string {
  if (/\d/.test(word)) return word;
  let w = word;
  if (w.length > 3) w = w.replace(w.length > 4 ? /(es|s)$/ : /s$/, "");
  if (w.length > 3) w = w.replace(w.length > 4 ? /(an|en|ar|er|ir|[aeiou])$/ : /[aeiou]$/, "");
  return w.slice(0, 6);
}

export function tokenize(text: string): string[] {
  const words = normalize(text).match(/sub-\d+|\d+(?:[:.-]\d+)*|[a-z]+/g) ?? [];
  return words.filter((w) => !STOPWORDS.has(w)).map((w) => stem(SYNONYMS[w] ?? w));
}

const DAYS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];

/** Specific things a question names. An answer about a different one is wrong, however similar it reads. */
export function entities(text: string): string[] {
  const t = normalize(text);
  return [...new Set([...(t.match(/sub-\d+/g) ?? []), ...DAYS.filter((d) => t.includes(d))])];
}
