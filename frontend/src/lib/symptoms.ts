// The symptom list (loaded once per visit) and search inside it.
import { api } from "./api";
import type { SymptomInfo, SymptomList } from "./types";

// Kept in memory, so the picker, analyzing and result pages load it only once.
let listPromise: Promise<SymptomList> | null = null;

export function loadSymptomList(): Promise<SymptomList> {
  if (!listPromise) {
    listPromise = api<SymptomList>("/api/symptoms").catch((error) => {
      listPromise = null; // allow "try again"
      throw error;
    });
  }
  return listPromise;
}

/**
 * Lower-case, "_" and "-" become spaces, Arabic spelling variants unified.
 * LINKED: same rules as normalize() in ml-api/knowledge/loader.py, so typing
 * "ارق" finds "أرق" here just like in the ML API's free-text search.
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\u0640\u064B-\u0652]/g, "") // tatweel and short-vowel marks
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Symptom ids travel between pages in the address (?symptoms=... and &asked=...). Some ids contain
 * commas ("muscle cramps, contractures, or spasms"), so the list is joined with "|", which no id has.
 * LINKED: ml-api/knowledge/check_knowledge.py fails if a symptom id ever contains "|".
 */
const ID_SEPARATOR = "|";

export function idsToParam(ids: string[]): string {
  return ids.join(ID_SEPARATOR);
}

export function idsFromParam(param: string | null): string[] {
  return (param ?? "").split(ID_SEPARATOR).filter(Boolean);
}

/** Symptoms whose English name, Arabic name or other words contain the query. */
export function searchSymptoms(
  symptoms: SymptomInfo[],
  query: string,
): SymptomInfo[] {
  const q = normalize(query);
  if (!q) return symptoms;
  return symptoms.filter((s) =>
    [s.en, s.ar, ...s.also].some((word) => normalize(word).includes(q)),
  );
}
