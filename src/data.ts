/**
 * Loads the synthetic curriculum + candidate data shipped with the challenge.
 * Files are read fresh from disk so judges can swap in their own data
 * without touching the engine.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Candidate, CompanyInfo, Curriculum } from "./types.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const dataDir = `${here}../data/`;

function loadJson<T>(file: string): T {
  const raw = readFileSync(`${dataDir}${file}`, "utf8");
  return JSON.parse(raw) as T;
}

export const curriculum: Curriculum = loadJson<Curriculum>("curriculum.json");

export const candidates: Candidate[] = loadJson<{ candidates: Candidate[] }>("candidates.json").candidates;

export const companies: CompanyInfo[] = loadJson<{ companies: CompanyInfo[] }>("companies.json").companies;

/** day -> module index (1-based module number) */
const dayModuleCache = new Map<number, number>();

/**
 * Module `days` arrays are inclusive ranges, e.g. [7, 10] means days 7..10.
 * (Some datasets enumerate individual days instead; both are handled.
 * NOTE: a 2-element array is always treated as a range, per this dataset.)
 */
function moduleCoversDay(m: CurriculumModule, day: number): boolean {
  if (m.days.length === 2) {
    const [start, end] = m.days as [number, number];
    return day >= start && day <= end;
  }
  return m.days.includes(day);
}

export function moduleOfDay(day: number): number {
  const cached = dayModuleCache.get(day);
  if (cached !== undefined) return cached;
  for (const m of curriculum.modules) {
    if (moduleCoversDay(m, day)) {
      dayModuleCache.set(day, m.n);
      return m.n;
    }
  }
  return 0;
}

export function dayInfo(day: number): CurriculumDay | undefined {
  return curriculum.days.find((d) => d.day === day);
}

/** find a candidate by member id (used by tests / demo UI) */
export function findCandidate(id: string): Candidate | undefined {
  return candidates.find((c) => c.member.id === id);
}

/** find a company profile by id (used by the company interview mode) */
export function findCompany(id: string): CompanyInfo | undefined {
  return companies.find((c) => c.id === id);
}
