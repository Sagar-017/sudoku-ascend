/// <reference types="node" />
// Generates the puzzle sets shipped with the app: src/data/puzzles.json
// Run: npm run generate   (deterministic: same seed => same puzzles)
import { writeFileSync } from 'node:fs';
import {
  carve,
  clueCount,
  countSolutions,
  grade,
  mulberry32,
  openingNakedSingles,
  randomSolution,
  serialize,
  type Grid,
} from '../src/engine/sudoku.ts';

const SETS = 10;
const SEED = Number(process.env.SEED ?? 20261210);
const rng = mulberry32(SEED);

interface Spec {
  id: number;
  name: string;
  games: number;
  accept: (p: Grid) => { ok: boolean; score: number };
  make: () => Grid;
}

const ri = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));

const LEVELS: Spec[] = [
  {
    id: 1,
    name: 'Calm',
    games: 10,
    make: () => carve(randomSolution(rng), rng, ri(35, 38), true),
    accept: (p) => {
      const g = grade(p, 4);
      const hidden = g.counts['Hidden single'] ?? 0;
      // easy (singles only) but not obvious: few free cells at the start, needs hidden singles
      const ok = g.solved && g.maxTier === 1 && openingNakedSingles(p) <= 6 && hidden >= 20;
      return { ok, score: 81 - clueCount(p) - openingNakedSingles(p) };
    },
  },
  {
    id: 2,
    name: 'Focus',
    games: 8,
    make: () => carve(randomSolution(rng), rng, ri(28, 31), true),
    accept: (p) => {
      const g = grade(p, 4);
      const ok = g.solved && g.maxTier === 1 && openingNakedSingles(p) <= 3 && clueCount(p) <= 32;
      return { ok, score: 81 - clueCount(p) - openingNakedSingles(p) * 2 };
    },
  },
  {
    id: 3,
    name: 'Sharp',
    games: 6,
    make: () => carve(randomSolution(rng), rng, ri(25, 28), true),
    accept: (p) => {
      const g = grade(p, 4);
      const ok = g.solved && g.maxTier === 2 && clueCount(p) <= 29;
      return { ok, score: g.score };
    },
  },
  {
    id: 4,
    name: 'Master',
    games: 5,
    make: () => carve(randomSolution(rng), rng, 17, rng() < 0.5),
    accept: (p) => {
      const g = grade(p, 4);
      const ok = g.solved && g.maxTier >= 3 && clueCount(p) <= 27;
      return { ok, score: g.score + g.maxTier * 100 };
    },
  },
  {
    id: 5,
    name: 'GOD',
    games: 3,
    make: () => carve(randomSolution(rng), rng, 17, false),
    accept: (p) => {
      const g = grade(p, 4);
      if (g.solved) return { ok: false, score: 0 };
      // beyond every human technique we grade with; rank by search effort
      // and how early the expert solver gets stuck (more cells left = harder)
      const { guesses } = countSolutions(p, 2);
      return { ok: clueCount(p) <= 25, score: g.remaining * 20 + guesses * 5 + (30 - clueCount(p)) };
    },
  },
];

const seen = new Set<string>();
const out: { levels: { id: number; name: string; games: number }[]; sets: string[][][] } = {
  levels: LEVELS.map(({ id, name, games }) => ({ id, name, games })),
  sets: Array.from({ length: SETS }, () => []),
};

for (const spec of LEVELS) {
  const need = spec.games * SETS;
  // over-generate so we can keep the best spread, more for GOD to pick the hardest
  const target = spec.id === 5 ? need * 30 : need;
  const pool: { p: string; score: number }[] = [];
  let tries = 0;
  const t0 = Date.now();
  while (pool.length < target) {
    tries++;
    const p = spec.make();
    const key = serialize(p);
    if (seen.has(key)) continue;
    const r = spec.accept(p);
    if (!r.ok) continue;
    seen.add(key);
    pool.push({ p: key, score: r.score });
  }
  pool.sort((a, b) => a.score - b.score);
  const chosen = spec.id === 5 ? pool.slice(pool.length - need) : pool;
  // stratify: each set gets one puzzle from each difficulty band, so every set has the same curve
  for (let band = 0; band < spec.games; band++) {
    const slice = chosen.slice(band * SETS, band * SETS + SETS);
    const order = slice.map((x) => x.p);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    order.forEach((p, s) => {
      out.sets[s][spec.id - 1] ??= [];
      out.sets[s][spec.id - 1].push(p);
    });
  }
  console.log(`Level ${spec.id} ${spec.name}: ${pool.length} accepted / ${tries} tries in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

writeFileSync(new URL('../src/data/puzzles.json', import.meta.url), JSON.stringify(out));
console.log('Wrote src/data/puzzles.json');
