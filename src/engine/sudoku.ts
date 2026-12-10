// Sudoku engine: solving, uniqueness checks, human-style grading and hints.
// Pure TypeScript with no imports so it runs in the app and in Node scripts/tests.

export type Grid = number[]; // 81 cells, 0 = empty, 1..9 = digit

export const ALL = 0x1ff; // bits 0..8 => digits 1..9

export const ROW_OF: number[] = [];
export const COL_OF: number[] = [];
export const BOX_OF: number[] = [];
for (let i = 0; i < 81; i++) {
  ROW_OF.push(Math.floor(i / 9));
  COL_OF.push(i % 9);
  BOX_OF.push(Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3));
}

/** 27 units: 9 rows, 9 columns, 9 boxes. Each is a list of 9 cell indexes. */
export const UNITS: number[][] = [];
for (let r = 0; r < 9; r++) UNITS.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) UNITS.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) {
  const r0 = Math.floor(b / 3) * 3;
  const c0 = (b % 3) * 3;
  const u: number[] = [];
  for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) u.push((r0 + dr) * 9 + c0 + dc);
  UNITS.push(u);
}

/** Peers of each cell (same row, column or box), excluding itself. */
export const PEERS: number[][] = [];
for (let i = 0; i < 81; i++) {
  const s = new Set<number>();
  for (const u of [UNITS[ROW_OF[i]], UNITS[9 + COL_OF[i]], UNITS[18 + BOX_OF[i]]]) {
    for (const j of u) if (j !== i) s.add(j);
  }
  PEERS.push([...s]);
}

const POP: number[] = [];
for (let m = 0; m < 512; m++) {
  let c = 0;
  for (let b = m; b; b &= b - 1) c++;
  POP.push(c);
}
export const popcount = (m: number) => POP[m];
export const bit = (d: number) => 1 << (d - 1);
export function digitsOf(mask: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (mask & bit(d)) out.push(d);
  return out;
}
const lowDigit = (mask: number) => 31 - Math.clz32(mask & -mask) + 1;

export function parse(s: string): Grid {
  const g: Grid = [];
  for (const ch of s) {
    if (ch >= '1' && ch <= '9') g.push(ch.charCodeAt(0) - 48);
    else if (ch === '.' || ch === '0') g.push(0);
  }
  if (g.length !== 81) throw new Error('Puzzle must have 81 cells');
  return g;
}
export const serialize = (g: Grid) => g.map((v) => (v ? String(v) : '.')).join('');

/** Candidate mask for one cell given the placed digits. */
export function cellCandidates(g: Grid, i: number): number {
  if (g[i]) return 0;
  let used = 0;
  for (const p of PEERS[i]) if (g[p]) used |= bit(g[p]);
  return ALL & ~used;
}

export function allCandidates(g: Grid): number[] {
  return g.map((_, i) => cellCandidates(g, i));
}

/** Cells whose digit clashes with a peer. */
export function conflicts(g: Grid): Set<number> {
  const bad = new Set<number>();
  for (let i = 0; i < 81; i++) {
    if (!g[i]) continue;
    for (const p of PEERS[i]) if (g[p] === g[i]) bad.add(i);
  }
  return bad;
}

export function isComplete(g: Grid): boolean {
  return g.every((v) => v > 0) && conflicts(g).size === 0;
}

/**
 * Count solutions with backtracking (stops at `limit`). Returns the count and
 * the first solution found. Uses MRV (fewest candidates first).
 */
export function countSolutions(
  puzzle: Grid,
  limit = 2,
): { count: number; solution: Grid | null; guesses: number } {
  const g = puzzle.slice();
  const rows = new Array(9).fill(0);
  const cols = new Array(9).fill(0);
  const boxes = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = g[i];
    if (!v) continue;
    const b = bit(v);
    if (rows[ROW_OF[i]] & b || cols[COL_OF[i]] & b || boxes[BOX_OF[i]] & b) {
      return { count: 0, solution: null, guesses: 0 };
    }
    rows[ROW_OF[i]] |= b;
    cols[COL_OF[i]] |= b;
    boxes[BOX_OF[i]] |= b;
  }
  let count = 0;
  let guesses = 0;
  let solution: Grid | null = null;
  const empties: number[] = [];
  for (let i = 0; i < 81; i++) if (!g[i]) empties.push(i);

  const rec = (depth: number): boolean => {
    if (depth === empties.length) {
      count++;
      if (!solution) solution = g.slice();
      return count >= limit;
    }
    // pick the empty cell with the fewest candidates
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let k = depth; k < empties.length; k++) {
      const i = empties[k];
      const m = ALL & ~(rows[ROW_OF[i]] | cols[COL_OF[i]] | boxes[BOX_OF[i]]);
      const c = POP[m];
      if (c < bestCount) {
        bestCount = c;
        best = k;
        bestMask = m;
        if (c <= 1) break;
      }
    }
    if (bestCount === 0) return false;
    [empties[depth], empties[best]] = [empties[best], empties[depth]];
    const i = empties[depth];
    if (bestCount > 1) guesses += bestCount - 1;
    let m = bestMask;
    while (m) {
      const b = m & -m;
      m &= m - 1;
      g[i] = lowDigit(b);
      rows[ROW_OF[i]] |= b;
      cols[COL_OF[i]] |= b;
      boxes[BOX_OF[i]] |= b;
      if (rec(depth + 1)) return true;
      rows[ROW_OF[i]] &= ~b;
      cols[COL_OF[i]] &= ~b;
      boxes[BOX_OF[i]] &= ~b;
    }
    g[i] = 0;
    [empties[depth], empties[best]] = [empties[best], empties[depth]];
    return false;
  };
  rec(0);
  return { count, solution, guesses };
}

export function solve(puzzle: Grid): Grid | null {
  return countSolutions(puzzle, 1).solution;
}
export function hasUniqueSolution(puzzle: Grid): boolean {
  return countSolutions(puzzle, 2).count === 1;
}

// ---------------------------------------------------------------------------
// Human-style logical solver used for grading puzzles and for hints.
// Technique tiers:
//   1 naked single, 1 hidden single
//   2 naked pair, pointing pair, box/line reduction
//   3 hidden pair, naked triple, hidden triple
//   4 X-Wing, XY-Wing, Swordfish, naked quad
// Anything that needs more than tier 4 is "GOD" territory.
// ---------------------------------------------------------------------------

export type Technique =
  | 'Naked single'
  | 'Hidden single'
  | 'Naked pair'
  | 'Pointing pair'
  | 'Box/line reduction'
  | 'Hidden pair'
  | 'Naked triple'
  | 'Hidden triple'
  | 'X-Wing'
  | 'XY-Wing'
  | 'Swordfish'
  | 'Naked quad';

export const TECH_TIER: Record<Technique, number> = {
  'Naked single': 1,
  'Hidden single': 1,
  'Naked pair': 2,
  'Pointing pair': 2,
  'Box/line reduction': 2,
  'Hidden pair': 3,
  'Naked triple': 3,
  'Hidden triple': 3,
  'X-Wing': 4,
  'XY-Wing': 4,
  Swordfish: 4,
  'Naked quad': 4,
};

export interface GradeResult {
  solved: boolean;
  maxTier: number;
  counts: Partial<Record<Technique, number>>;
  /** number of placements made by naked singles at the very start (how "obvious" it is) */
  steps: number;
  score: number;
  /** empty cells left when the logical solver got stuck (0 when solved) */
  remaining: number;
  /** the board as far as the logical solver got */
  board: Grid;
}

interface State {
  g: Grid;
  c: number[]; // candidate masks
}

function place(s: State, i: number, d: number) {
  s.g[i] = d;
  s.c[i] = 0;
  const b = bit(d);
  for (const p of PEERS[i]) s.c[p] &= ~b;
}

function findNakedSingle(s: State): { cell: number; digit: number } | null {
  for (let i = 0; i < 81; i++) {
    if (!s.g[i] && POP[s.c[i]] === 1) return { cell: i, digit: lowDigit(s.c[i]) };
  }
  return null;
}

function findHiddenSingle(s: State): { cell: number; digit: number; unit: number } | null {
  // boxes first (most natural for humans), then rows, then columns
  const order = [...Array(9).keys()].map((k) => 18 + k).concat([...Array(18).keys()]);
  for (const ui of order) {
    const u = UNITS[ui];
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      let where = -1;
      let n = 0;
      let placed = false;
      for (const i of u) {
        if (s.g[i] === d) {
          placed = true;
          break;
        }
        if (s.c[i] & b) {
          n++;
          where = i;
        }
      }
      if (!placed && n === 1) return { cell: where, digit: d, unit: ui };
    }
  }
  return null;
}

// Each elimination technique returns true if it removed at least one candidate.

function nakedSubset(s: State, size: number): boolean {
  for (const u of UNITS) {
    const cells = u.filter((i) => !s.g[i] && POP[s.c[i]] >= 2 && POP[s.c[i]] <= size);
    const combos = combinations(cells, size);
    for (const combo of combos) {
      let m = 0;
      for (const i of combo) m |= s.c[i];
      if (POP[m] !== size) continue;
      let changed = false;
      for (const i of u) {
        if (s.g[i] || combo.includes(i)) continue;
        if (s.c[i] & m) {
          s.c[i] &= ~m;
          changed = true;
        }
      }
      if (changed) return true;
    }
  }
  return false;
}

function hiddenSubset(s: State, size: number): boolean {
  for (const u of UNITS) {
    const digits: number[] = [];
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      if (u.some((i) => s.g[i] === d)) continue;
      const n = u.filter((i) => s.c[i] & b).length;
      if (n >= 2 && n <= size) digits.push(d);
    }
    for (const combo of combinations(digits, size)) {
      let m = 0;
      for (const d of combo) m |= bit(d);
      const cells = u.filter((i) => s.c[i] & m);
      if (cells.length !== size) continue;
      let changed = false;
      for (const i of cells) {
        if (s.c[i] & ~m) {
          s.c[i] &= m;
          changed = true;
        }
      }
      if (changed) return true;
    }
  }
  return false;
}

function pointing(s: State): boolean {
  // candidates of a digit in a box all on one row/col -> eliminate from rest of that row/col
  for (let b = 0; b < 9; b++) {
    const box = UNITS[18 + b];
    for (let d = 1; d <= 9; d++) {
      const bm = bit(d);
      const cells = box.filter((i) => s.c[i] & bm);
      if (cells.length < 2) continue;
      const r = ROW_OF[cells[0]];
      const c = COL_OF[cells[0]];
      let line: number[] | null = null;
      if (cells.every((i) => ROW_OF[i] === r)) line = UNITS[r];
      else if (cells.every((i) => COL_OF[i] === c)) line = UNITS[9 + c];
      if (!line) continue;
      let changed = false;
      for (const i of line) {
        if (BOX_OF[i] !== b && s.c[i] & bm) {
          s.c[i] &= ~bm;
          changed = true;
        }
      }
      if (changed) return true;
    }
  }
  return false;
}

function boxLine(s: State): boolean {
  // candidates of a digit in a row/col all in one box -> eliminate from rest of that box
  for (let ui = 0; ui < 18; ui++) {
    const line = UNITS[ui];
    for (let d = 1; d <= 9; d++) {
      const bm = bit(d);
      const cells = line.filter((i) => s.c[i] & bm);
      if (cells.length < 2) continue;
      const b = BOX_OF[cells[0]];
      if (!cells.every((i) => BOX_OF[i] === b)) continue;
      let changed = false;
      for (const i of UNITS[18 + b]) {
        if (!line.includes(i) && s.c[i] & bm) {
          s.c[i] &= ~bm;
          changed = true;
        }
      }
      if (changed) return true;
    }
  }
  return false;
}

function fish(s: State, size: number): boolean {
  for (let d = 1; d <= 9; d++) {
    const bm = bit(d);
    for (const byRow of [true, false]) {
      // base lines with 2..size candidate positions
      const lines: { idx: number; pos: number }[] = [];
      for (let k = 0; k < 9; k++) {
        const u = UNITS[byRow ? k : 9 + k];
        let pos = 0;
        let n = 0;
        u.forEach((i, j) => {
          if (s.c[i] & bm) {
            pos |= 1 << j;
            n++;
          }
        });
        if (n >= 2 && n <= size) lines.push({ idx: k, pos });
      }
      for (const combo of combinations(lines, size)) {
        let pos = 0;
        for (const l of combo) pos |= l.pos;
        if (POP[pos] !== size) continue;
        const baseIdx = combo.map((l) => l.idx);
        let changed = false;
        for (let j = 0; j < 9; j++) {
          if (!(pos & (1 << j))) continue;
          const cover = UNITS[byRow ? 9 + j : j];
          for (const i of cover) {
            const lineIdx = byRow ? ROW_OF[i] : COL_OF[i];
            if (!baseIdx.includes(lineIdx) && s.c[i] & bm) {
              s.c[i] &= ~bm;
              changed = true;
            }
          }
        }
        if (changed) return true;
      }
    }
  }
  return false;
}

function sees(a: number, b: number) {
  return a !== b && (ROW_OF[a] === ROW_OF[b] || COL_OF[a] === COL_OF[b] || BOX_OF[a] === BOX_OF[b]);
}

function xyWing(s: State): boolean {
  const bivalue: number[] = [];
  for (let i = 0; i < 81; i++) if (!s.g[i] && POP[s.c[i]] === 2) bivalue.push(i);
  for (const pivot of bivalue) {
    const pm = s.c[pivot];
    const wings = bivalue.filter((w) => sees(pivot, w) && POP[s.c[w] & pm] === 1);
    for (let a = 0; a < wings.length; a++) {
      for (let b = a + 1; b < wings.length; b++) {
        const w1 = wings[a];
        const w2 = wings[b];
        const x = s.c[w1] & pm;
        const y = s.c[w2] & pm;
        if (x === y) continue;
        const z1 = s.c[w1] & ~pm;
        const z2 = s.c[w2] & ~pm;
        if (z1 !== z2 || POP[z1] !== 1) continue;
        let changed = false;
        for (let i = 0; i < 81; i++) {
          if (i === w1 || i === w2 || i === pivot) continue;
          if (s.c[i] & z1 && sees(i, w1) && sees(i, w2)) {
            s.c[i] &= ~z1;
            changed = true;
          }
        }
        if (changed) return true;
      }
    }
  }
  return false;
}

function combinations<T>(arr: T[], k: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, acc: T[]) => {
    if (acc.length === k) {
      out.push(acc.slice());
      return;
    }
    for (let i = start; i < arr.length; i++) {
      acc.push(arr[i]);
      rec(i + 1, acc);
      acc.pop();
    }
  };
  if (k <= arr.length) rec(0, []);
  return out;
}

const ELIMINATIONS: { tech: Technique; run: (s: State) => boolean }[] = [
  { tech: 'Pointing pair', run: pointing },
  { tech: 'Box/line reduction', run: boxLine },
  { tech: 'Naked pair', run: (s) => nakedSubset(s, 2) },
  { tech: 'Hidden pair', run: (s) => hiddenSubset(s, 2) },
  { tech: 'Naked triple', run: (s) => nakedSubset(s, 3) },
  { tech: 'Hidden triple', run: (s) => hiddenSubset(s, 3) },
  { tech: 'X-Wing', run: (s) => fish(s, 2) },
  { tech: 'XY-Wing', run: xyWing },
  { tech: 'Swordfish', run: (s) => fish(s, 3) },
  { tech: 'Naked quad', run: (s) => nakedSubset(s, 4) },
];

/**
 * Solve like a human would, always using the easiest technique available.
 * `maxTier` limits which techniques may be used.
 */
export function grade(puzzle: Grid, maxTier = 4): GradeResult {
  const s: State = { g: puzzle.slice(), c: allCandidates(puzzle) };
  const counts: Partial<Record<Technique, number>> = {};
  const bump = (t: Technique) => (counts[t] = (counts[t] ?? 0) + 1);
  let worst = 0;
  let steps = 0;
  let score = 0;
  for (;;) {
    if (s.g.every((v) => v)) break;
    if (s.c.some((m, i) => !s.g[i] && m === 0)) break; // contradiction (should not happen)
    const hs = findHiddenSingle(s);
    const ns = hs ? null : findNakedSingle(s);
    // prefer a naked single only if no hidden single exists; both are tier 1
    const single = hs ?? ns;
    if (single) {
      place(s, single.cell, single.digit);
      bump(hs ? 'Hidden single' : 'Naked single');
      worst = Math.max(worst, 1);
      steps++;
      score += hs ? 1 : 2;
      continue;
    }
    let progressed = false;
    for (const e of ELIMINATIONS) {
      if (TECH_TIER[e.tech] > maxTier) continue;
      if (e.run(s)) {
        bump(e.tech);
        worst = Math.max(worst, TECH_TIER[e.tech]);
        score += TECH_TIER[e.tech] * 15;
        progressed = true;
        break;
      }
    }
    if (!progressed) break;
  }
  const remaining = s.g.filter((v) => !v).length;
  const solved = remaining === 0;
  return { solved, maxTier: solved ? worst : 99, counts, steps, score, remaining, board: s.g };
}

/** How many cells can be filled at the very start by naked singles alone. */
export function openingNakedSingles(puzzle: Grid): number {
  let n = 0;
  for (let i = 0; i < 81; i++) if (!puzzle[i] && POP[cellCandidates(puzzle, i)] === 1) n++;
  return n;
}

const UNIT_NAMES = (ui: number) =>
  ui < 9 ? `row ${ui + 1}` : ui < 18 ? `column ${ui - 8}` : `this 3×3 box`;

export interface Hint {
  cell: number;
  digit: number;
  reason: string;
}

/**
 * Find the friendliest next move for the player's current board.
 * Wrong entries are ignored (we look at givens + correct entries only) so the
 * hint is always true. Falls back to revealing a cell from the solution.
 */
export function findHint(current: Grid, solution: Grid): Hint | null {
  const clean = current.map((v, i) => (v && v === solution[i] ? v : 0));
  const empties = clean.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (!empties.length) return null;
  const s: State = { g: clean.slice(), c: allCandidates(clean) };
  const prefer = (cell: number) => !current[cell]; // prefer cells the player hasn't touched
  const hs = findHiddenSingle(s);
  if (hs && prefer(hs.cell)) {
    return {
      cell: hs.cell,
      digit: hs.digit,
      reason: `${hs.digit} can only go in this cell within ${UNIT_NAMES(hs.unit)}.`,
    };
  }
  const ns = findNakedSingle(s);
  if (ns && prefer(ns.cell)) {
    return {
      cell: ns.cell,
      digit: ns.digit,
      reason: `Every other number already appears in this cell's row, column or box.`,
    };
  }
  // fall back: pick the empty (or wrong) cell with fewest candidates
  let best = empties[0];
  for (const i of empties) if (POP[s.c[i]] < POP[s.c[best]] || (!prefer(best) && prefer(i))) best = i;
  return { cell: best, digit: solution[best], reason: 'A tricky spot. Here is the answer for this cell.' };
}

// ---------------------------------------------------------------------------
// Generation helpers (used by scripts/generate.ts, also handy in tests)
// ---------------------------------------------------------------------------

export type Rng = () => number;
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(arr: T[], rng: Rng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function randomSolution(rng: Rng): Grid {
  const g: Grid = new Array(81).fill(0);
  const fill = (k: number): boolean => {
    if (k === 81) return true;
    const ds = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
    const m = cellCandidates(g, k);
    for (const d of ds) {
      if (!(m & bit(d))) continue;
      g[k] = d;
      if (fill(k + 1)) return true;
    }
    g[k] = 0;
    return false;
  };
  fill(0);
  return g;
}

/**
 * Remove clues one at a time (in random order, optionally symmetric pairs)
 * while the puzzle keeps a unique solution. Stops at `minClues`.
 */
export function carve(solution: Grid, rng: Rng, minClues = 17, symmetric = false): Grid {
  const p = solution.slice();
  const order = shuffle([...Array(81).keys()], rng);
  let clues = 81;
  for (const i of order) {
    if (clues <= minClues) break;
    if (!p[i]) continue;
    const j = 80 - i;
    const cells = symmetric && j !== i && p[j] ? [i, j] : [i];
    const saved = cells.map((k) => p[k]);
    cells.forEach((k) => (p[k] = 0));
    if (clues - cells.length >= minClues && hasUniqueSolution(p)) clues -= cells.length;
    else cells.forEach((k, n) => (p[k] = saved[n]));
  }
  return p;
}

export const clueCount = (g: Grid) => g.filter((v) => v).length;
