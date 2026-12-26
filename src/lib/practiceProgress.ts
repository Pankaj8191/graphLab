import { PRACTICE_PROBLEM_IDS } from '../engine/practice';

const STORAGE_KEY = 'graphlab.practice.solved.v1';

/** Loads solved problem ids. Unknown ids and invalid storage are ignored. */
export function loadSolvedProblems(): Set<string> {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return new Set();
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((id): id is string => typeof id === 'string' && PRACTICE_PROBLEM_IDS.has(id)),
    );
  } catch {
    return new Set();
  }
}

/** Saves solved problem ids. Progress simply stays in memory if storage is unavailable. */
export function saveSolvedProblems(solved: ReadonlySet<string>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...solved]));
  } catch {
    // Storage can be unavailable (private mode or embedded preview).
  }
}
