/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allSetsCleared,
  canStartNextSet,
  formatTime,
  godPrice,
  godProductId,
  isGameUnlocked,
  isLevelUnlocked,
  isSetCleared,
  isSetOpen,
  LEVELS,
  pointsFor,
  puzzleKey,
  rankFor,
  REALMS,
  recordResult,
  SET_COUNT,
  totalPoints,
  type Results,
} from '../src/state/rules.ts';

const solveLevel = (r: Results, set: number, level: number) => {
  for (let g = 0; g < LEVELS[level - 1].games; g++)
    r[puzzleKey(set, level, g)] = recordResult(r[puzzleKey(set, level, g)], { seconds: 100, points: 50, revealed: false });
};

test('levels and games unlock in order', () => {
  const r: Results = {};
  assert.ok(isGameUnlocked(r, 0, 1, 0));
  assert.ok(!isGameUnlocked(r, 0, 1, 1));
  assert.ok(!isLevelUnlocked(r, 0, 2));
  r[puzzleKey(0, 1, 0)] = recordResult(undefined, { seconds: 10, points: 0, revealed: true });
  assert.ok(isGameUnlocked(r, 0, 1, 1), 'a revealed puzzle still opens the next one');
  solveLevel(r, 0, 1);
  assert.ok(isLevelUnlocked(r, 0, 2));
  assert.ok(!isGameUnlocked(r, 0, 2, 1));
});

test('one set at a time, all sets open after clearing all 10', () => {
  const r: Results = {};
  assert.ok(isSetOpen(r, 0, 0));
  assert.ok(!isSetOpen(r, 0, 1));
  assert.ok(!canStartNextSet(r, 0));
  for (let l = 1; l <= 4; l++) solveLevel(r, 0, l);
  assert.ok(isSetCleared(r, 0), 'GOD level is optional for moving on');
  assert.ok(canStartNextSet(r, 0));
  assert.ok(!isSetOpen(r, 1, 0), 'previous set hidden while playing the next');
  for (let s = 1; s < SET_COUNT; s++) for (let l = 1; l <= 4; l++) solveLevel(r, s, l);
  assert.ok(allSetsCleared(r));
  for (let s = 0; s < SET_COUNT; s++) assert.ok(isSetOpen(r, SET_COUNT - 1, s));
  assert.ok(!canStartNextSet(r, SET_COUNT - 1), 'no set after the last one');
});

test('GOD prices: ₹100 for the first set, ₹10 after', () => {
  assert.equal(godPrice(0), 100);
  for (let s = 1; s < SET_COUNT; s++) assert.equal(godPrice(s), 10);
  assert.equal(godProductId(0), 'god_set_01');
  assert.equal(godProductId(9), 'god_set_10');
});

test('points reward speed and penalise hints and mistakes', () => {
  assert.equal(pointsFor(1, LEVELS[0].parSeconds, 0, 0), 100);
  assert.equal(pointsFor(1, 0, 0, 0), 200);
  assert.equal(pointsFor(1, 99999, 0, 0), 50);
  assert.equal(pointsFor(5, LEVELS[4].parSeconds, 0, 0), 1500);
  assert.equal(pointsFor(1, LEVELS[0].parSeconds, 1, 0), 85);
  assert.equal(pointsFor(1, LEVELS[0].parSeconds, 0, 20), 75);
  assert.ok(pointsFor(1, LEVELS[0].parSeconds, 3, 0) > 0);
});

test('replays keep the best score and time', () => {
  let r = recordResult(undefined, { seconds: 300, points: 100, revealed: false });
  r = recordResult(r, { seconds: 500, points: 60, revealed: false });
  assert.equal(r.points, 100);
  assert.equal(r.bestTime, 300);
  r = recordResult(r, { seconds: 200, points: 150, revealed: false });
  assert.equal(r.points, 150);
  assert.equal(r.bestTime, 200);
  // reveal first, then a real solve
  let q = recordResult(undefined, { seconds: 50, points: 0, revealed: true });
  assert.equal(q.points, 0);
  q = recordResult(q, { seconds: 400, points: 90, revealed: false });
  assert.equal(q.bestTime, 400);
  assert.equal(totalPoints({ a: r, b: q }), 240);
});

test('ranks', () => {
  assert.equal(rankFor(0).name, 'Novice');
  assert.equal(rankFor(999).name, 'Novice');
  assert.equal(rankFor(1000).name, 'Thinker');
  assert.equal(rankFor(60000).name, 'Sudoku God');
  assert.equal(rankFor(60000).next, null);
});

test('time format', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(75), '1:15');
  assert.equal(formatTime(3725), '1:02:05');
});

test('every realm has a unique name and a unique GOD boss', () => {
  assert.equal(REALMS.length, SET_COUNT);
  assert.equal(new Set(REALMS.map((r) => r.name)).size, SET_COUNT);
  assert.equal(new Set(REALMS.map((r) => r.god)).size, SET_COUNT);
});
