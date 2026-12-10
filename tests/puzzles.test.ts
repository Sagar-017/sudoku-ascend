/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  clueCount,
  conflicts,
  countSolutions,
  findHint,
  grade,
  mulberry32,
  parse,
  solve,
} from '../src/engine/sudoku.ts';
import { LEVELS, SET_COUNT } from '../src/state/rules.ts';

const data = JSON.parse(readFileSync(new URL('../src/data/puzzles.json', import.meta.url), 'utf8')) as {
  sets: string[][][];
};

test('there are 10 sets, each with 10/8/6/5/3 games', () => {
  assert.equal(data.sets.length, SET_COUNT);
  for (const set of data.sets) {
    assert.deepEqual(
      set.map((l) => l.length),
      LEVELS.map((L) => L.games),
    );
  }
});

test('every puzzle is valid, distinct and has exactly one solution', () => {
  const seen = new Set<string>();
  for (const set of data.sets)
    for (const level of set)
      for (const p of level) {
        assert.equal(p.length, 81);
        assert.ok(!seen.has(p), 'duplicate puzzle');
        seen.add(p);
        const g = parse(p);
        assert.equal(conflicts(g).size, 0);
        assert.equal(countSolutions(g, 2).count, 1);
      }
  assert.equal(seen.size, SET_COUNT * 32);
});

test('difficulty matches the level', () => {
  data.sets.forEach((set, s) => {
    set.forEach((level, li) => {
      for (const p of level) {
        const g = grade(parse(p), 4);
        const where = `set ${s + 1} level ${li + 1}`;
        if (li <= 1) assert.ok(g.solved && g.maxTier === 1, `${where}: should need singles only`);
        if (li === 2) assert.ok(g.solved && g.maxTier === 2, `${where}: should need pairs/pointing`);
        if (li === 3) assert.ok(g.solved && g.maxTier >= 3, `${where}: should need advanced techniques`);
        if (li === 4) assert.ok(!g.solved, `${where}: GOD must defeat every technique we grade with`);
      }
    });
  });
});

test('levels get harder: fewer clues on average', () => {
  const avg = LEVELS.map((_, li) => {
    const all = data.sets.flatMap((s) => s[li]).map((p) => clueCount(parse(p)));
    return all.reduce((a, b) => a + b, 0) / all.length;
  });
  console.log('average clues per level', avg.map((a) => a.toFixed(1)).join(' / '));
  for (let i = 1; i < avg.length; i++) assert.ok(avg[i] < avg[i - 1], `level ${i + 1} should have fewer clues`);
});

test('hints are always correct, even on boards with wrong entries', () => {
  const rng = mulberry32(7);
  for (const set of data.sets.slice(0, 3))
    for (const level of set)
      for (const p of level) {
        const puzzle = parse(p);
        const sol = solve(puzzle)!;
        const board = puzzle.slice();
        // fill some cells right and a few wrong
        for (let i = 0; i < 81; i++) {
          if (board[i]) continue;
          const r = rng();
          if (r < 0.3) board[i] = sol[i];
          else if (r < 0.35) board[i] = (sol[i] % 9) + 1;
        }
        const h = findHint(board, sol);
        assert.ok(h);
        assert.equal(h.digit, sol[h.cell]);
        assert.ok(!puzzle[h.cell], 'hint must not point at a given');
      }
});

test('the logical solver never places a wrong digit', () => {
  for (const set of data.sets)
    for (const level of set)
      for (const p of level) {
        const puzzle = parse(p);
        const sol = solve(puzzle)!;
        const g = grade(puzzle, 4);
        g.board.forEach((v, i) => {
          if (v) assert.equal(v, sol[i]);
        });
      }
});

test('a famous very hard puzzle is out of reach of the technique grader', () => {
  // widely published "world's hardest sudoku" (Arto Inkala, 2012)
  const p = parse('8..........36......7..9.2...5...7.......457.....1...3...1....68..85...1..9....4..');
  assert.equal(countSolutions(p, 2).count, 1);
  assert.equal(grade(p, 4).solved, false);
});

test('each realm has its own GOD puzzles', () => {
  const gods = data.sets.flatMap((s) => s[4]);
  assert.equal(new Set(gods).size, gods.length);
});
