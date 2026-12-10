// Game rules: unlocking, pricing, points and ranks.
// Pure functions with no React or storage, so they are easy to test.

export const SET_COUNT = 10;
export const LEVELS = [
  { id: 1, name: 'Calm', games: 10, base: 100, parSeconds: 6 * 60, blurb: 'Gentle start. Look for the only place a number fits.' },
  { id: 2, name: 'Focus', games: 8, base: 200, parSeconds: 9 * 60, blurb: 'Fewer clues. Scan rows, columns and boxes.' },
  { id: 3, name: 'Sharp', games: 6, base: 350, parSeconds: 14 * 60, blurb: 'Needs pairs and pointing. Notes help a lot.' },
  { id: 4, name: 'Master', games: 5, base: 600, parSeconds: 22 * 60, blurb: 'Triples, X-Wings and XY-Wings.' },
  { id: 5, name: 'GOD', games: 3, base: 1500, parSeconds: 40 * 60, blurb: 'Beyond the textbook. The hardest puzzles we could find.' },
] as const;
export const GOD_LEVEL = 5;

/**
 * Each set is a "realm" with its own name, and its GOD level is a named final
 * boss, so every realm's GOD level feels different (the puzzles are all unique too).
 */
export const REALMS = [
  { name: 'Dawn Garden', god: 'The Thorn Crown', tagline: 'Where every journey begins.' },
  { name: 'Misty Lake', god: 'The Drowned Bell', tagline: 'Calm water, hidden depths.' },
  { name: 'Copper Canyon', god: 'The Dust Titan', tagline: 'Echoes between red walls.' },
  { name: 'Moonlit Library', god: 'The Silent Archivist', tagline: 'Every answer is written somewhere.' },
  { name: 'Tidal Caves', god: 'The Leviathan', tagline: 'The sea keeps its secrets.' },
  { name: 'Lantern Market', god: 'The Night Merchant', tagline: 'Bargains glow after dark.' },
  { name: 'Glass Desert', god: 'The Mirage King', tagline: 'Not everything you see is true.' },
  { name: 'Aurora Peaks', god: 'The Frost Oracle', tagline: 'Thin air, clear minds.' },
  { name: 'Ember Temple', god: 'The Phoenix Heart', tagline: 'Burn bright, rise again.' },
  { name: 'Starfall Summit', god: 'The Last Star', tagline: 'The top of the world.' },
] as const;
export const realmName = (set: number) => REALMS[set]?.name ?? `Realm ${set + 1}`;
export const godName = (set: number) => REALMS[set]?.god ?? 'GOD';
export const HINTS_PER_GAME = 3;

/**
 * Product decision kept as a switch: when false, a player can move on to the
 * next set after clearing levels 1 to 4, and the paid GOD level is optional.
 * When true, the GOD level must be solved before the next set opens.
 */
export const REQUIRE_GOD_TO_ADVANCE = false;

// Prices in Indian rupees. The first GOD level costs more; every later set's GOD level is cheaper.
export const FIRST_GOD_PRICE_INR = 100;
export const NEXT_GOD_PRICE_INR = 10;
export const godProductId = (set: number) => `god_set_${String(set + 1).padStart(2, '0')}`;
export const godPrice = (set: number) => (set === 0 ? FIRST_GOD_PRICE_INR : NEXT_GOD_PRICE_INR);

export type PuzzleKey = string; // `${set}-${level}-${game}` (set and game 0-based, level 1-based)
export const puzzleKey = (set: number, level: number, game: number): PuzzleKey => `${set}-${level}-${game}`;

export interface Result {
  bestTime: number; // seconds, of a real solve; Infinity-like 0 if only revealed
  points: number; // best points
  solved: boolean; // solved by the player (not by the Solve button)
  revealed: boolean; // finished using the Solve button
  plays: number;
}
export type Results = Record<PuzzleKey, Result>;

export const isDone = (r?: Result) => !!r && (r.solved || r.revealed);

export function levelDoneCount(results: Results, set: number, level: number): number {
  const L = LEVELS[level - 1];
  let n = 0;
  for (let g = 0; g < L.games; g++) if (isDone(results[puzzleKey(set, level, g)])) n++;
  return n;
}
export const isLevelDone = (results: Results, set: number, level: number) =>
  levelDoneCount(results, set, level) === LEVELS[level - 1].games;

/** Free levels (1 to 4) done, plus GOD when REQUIRE_GOD_TO_ADVANCE. */
export function isSetCleared(results: Results, set: number): boolean {
  const last = REQUIRE_GOD_TO_ADVANCE ? GOD_LEVEL : GOD_LEVEL - 1;
  for (let l = 1; l <= last; l++) if (!isLevelDone(results, set, l)) return false;
  return true;
}

export const allSetsCleared = (results: Results) =>
  Array.from({ length: SET_COUNT }, (_, s) => s).every((s) => isSetCleared(results, s));

/**
 * The player sees one set at a time: `currentSet`. Once every set is cleared,
 * all sets open up for replay.
 */
export function isSetOpen(results: Results, currentSet: number, set: number): boolean {
  if (allSetsCleared(results)) return true;
  return set === currentSet;
}

export function canStartNextSet(results: Results, currentSet: number): boolean {
  return currentSet < SET_COUNT - 1 && isSetCleared(results, currentSet);
}

export function isLevelUnlocked(results: Results, set: number, level: number): boolean {
  if (level === 1) return true;
  return isLevelDone(results, set, level - 1);
}

export function isGodPurchased(purchases: Record<string, boolean>, set: number) {
  return !!purchases[godProductId(set)];
}

/** Within a level, game N opens after game N-1 is done (solved or revealed). */
export function isGameUnlocked(results: Results, set: number, level: number, game: number): boolean {
  if (!isLevelUnlocked(results, set, level)) return false;
  if (game === 0) return true;
  return isDone(results[puzzleKey(set, level, game - 1)]);
}

// ---------------------------------------------------------------------------
// Points
//   points = base x speed x hints x mistakes
//   speed:    2.0 when instant, 1.0 at par time, never below 0.5
//   hints:    -15% per hint used
//   mistakes: -5% per wrong number, at most -25%
//   Using Solve gives 0 points. Replays keep your best score.
// ---------------------------------------------------------------------------
export function pointsFor(level: number, seconds: number, hints: number, mistakes: number): number {
  const L = LEVELS[level - 1];
  const speed = Math.min(2, Math.max(0.5, 1 + (L.parSeconds - seconds) / L.parSeconds));
  const hintMul = Math.max(0, 1 - 0.15 * hints);
  const mistakeMul = 1 - Math.min(0.25, 0.05 * mistakes);
  return Math.round(L.base * speed * hintMul * mistakeMul);
}

export const totalPoints = (results: Results) => Object.values(results).reduce((a, r) => a + r.points, 0);
export const solvedCount = (results: Results) => Object.values(results).filter((r) => r.solved).length;

export const RANKS = [
  { name: 'Novice', min: 0 },
  { name: 'Thinker', min: 1000 },
  { name: 'Solver', min: 3000 },
  { name: 'Strategist', min: 7000 },
  { name: 'Master', min: 15000 },
  { name: 'Grandmaster', min: 30000 },
  { name: 'Sudoku God', min: 60000 },
] as const;

export function rankFor(points: number) {
  let i = 0;
  while (i + 1 < RANKS.length && points >= RANKS[i + 1].min) i++;
  const next = RANKS[i + 1];
  return {
    name: RANKS[i].name,
    index: i,
    next: next?.name ?? null,
    toNext: next ? next.min - points : 0,
    progress: next ? (points - RANKS[i].min) / (next.min - RANKS[i].min) : 1,
  };
}

export function recordResult(
  prev: Result | undefined,
  outcome: { seconds: number; points: number; revealed: boolean },
): Result {
  const base: Result = prev ?? { bestTime: 0, points: 0, solved: false, revealed: false, plays: 0 };
  if (outcome.revealed) return { ...base, revealed: true, plays: base.plays + 1 };
  return {
    ...base,
    solved: true,
    plays: base.plays + 1,
    bestTime: base.bestTime && base.solved ? Math.min(base.bestTime, outcome.seconds) : outcome.seconds,
    points: Math.max(base.points, outcome.points),
  };
}

export function formatTime(total: number): string {
  const s = Math.max(0, Math.floor(total));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return (h ? `${h}:` : '') + `${mm}:${String(sec).padStart(2, '0')}`;
}
