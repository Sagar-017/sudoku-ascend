import data from './puzzles.json';

/** sets[set][level - 1][game] -> 81-char puzzle string ('.' = empty) */
const sets = (data as { sets: string[][][] }).sets;

export function getPuzzle(set: number, level: number, game: number): string | null {
  return sets[set]?.[level - 1]?.[game] ?? null;
}
export const SETS_AVAILABLE = sets.length;
