import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, Pressable, Text, View } from 'react-native';
import { Board } from '../../../../components/Board';
import type { Celebration } from '../../../../components/Celebrate';
import { Button, Dialog, IconButton, Screen, T, tap, ThemeToggle, type IconName } from '../../../../components/ui';
import { getPuzzle } from '../../../../data/puzzles';
import { BOX_OF, COL_OF, findHint, parse, PEERS, ROW_OF, solve, UNITS, type Grid } from '../../../../engine/sudoku';
import { reportSolve, solvedByCount } from '../../../../services/backend';
import {
  formatTime,
  GOD_LEVEL,
  godName,
  HINTS_PER_GAME,
  isGameUnlocked,
  isGodPurchased,
  isSetOpen,
  LEVELS,
  pointsFor,
  puzzleKey,
  realmName,
  solvedCount,
  totalPoints,
} from '../../../../state/rules';
import { useStore } from '../../../../state/store';

interface Snapshot {
  board: number[];
  notes: number[];
}

export default function PlayScreen() {
  const params = useLocalSearchParams<{ set: string; level: string; game: string }>();
  const set = Number(params.set);
  const level = Number(params.level);
  const game = Number(params.game);
  const { state } = useStore();
  const raw = getPuzzle(set, level, game);
  const L = LEVELS[level - 1];

  const allowed =
    !!raw &&
    !!L &&
    isSetOpen(state.results, state.currentSet, set) &&
    isGameUnlocked(state.results, set, level, game) &&
    (level !== GOD_LEVEL || isGodPurchased(state.purchases, set));

  if (!allowed || !raw) {
    return (
      <Screen>
        <T v="h2">This puzzle is locked</T>
        <T v="muted">Finish the puzzles before it first.</T>
        <Button label="Back to home" onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  // key forces a fresh game state when moving to the next puzzle
  return <Game key={`${set}-${level}-${game}`} set={set} level={level} game={game} raw={raw} />;
}

function Game({ set, level, game, raw }: { set: number; level: number; game: number; raw: string }) {
  const { state, colors: c, finishPuzzle, saveGame } = useStore();
  const key = puzzleKey(set, level, game);
  const L = LEVELS[level - 1];
  const god = level === GOD_LEVEL;

  const puzzle = useMemo(() => parse(raw), [raw]);
  const solution = useMemo(() => solve(puzzle) as Grid, [puzzle]);
  const givens = useMemo(() => puzzle.map((v) => v > 0), [puzzle]);
  const saved = state.saved[key];

  const [board, setBoard] = useState<number[]>(() => saved?.board ?? puzzle.slice());
  const [notes, setNotes] = useState<number[]>(() => saved?.notes ?? new Array(81).fill(0));
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(saved?.hintsUsed ?? 0);
  const [mistakes, setMistakes] = useState(saved?.mistakes ?? 0);
  const [elapsed, setElapsed] = useState(saved?.elapsed ?? 0);
  // a game you come back to opens paused, at the time you left it
  const [paused, setPaused] = useState((saved?.elapsed ?? 0) > 0);
  const [finished, setFinished] = useState<null | { revealed: boolean; points: number; seconds: number }>(null);
  const [hintText, setHintText] = useState<string | null>(null);
  const [flashCell, setFlashCell] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<null | 'reset' | 'solve'>(null);
  const [solvedBy, setSolvedBy] = useState<number | null>(null);
  const [celebrate, setCelebrate] = useState<Celebration | null>(null);


  // ---- timer -------------------------------------------------------------
  useEffect(() => {
    if (paused || finished) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [paused, finished]);

  // ---- persistence of an unfinished game ---------------------------------
  const persist = useCallback((immediate = false) => {
    if (finished) return;
    const touched = elapsed > 0 || board.some((v, i) => v !== puzzle[i]) || notes.some((n) => n) || hintsUsed > 0;
    saveGame(key, touched ? { board, notes, elapsed, hintsUsed, mistakes } : null, immediate);
  }, [board, notes, hintsUsed, mistakes, finished, key, puzzle, saveGame, elapsed]);

  // Pause automatically when the app goes to the background.
  // Always keep the latest save function at hand, so leaving the screen (back
  // button, swipe, Android back) or closing the app saves the exact time.
  const persistRef = useRef(persist);
  useEffect(() => {
    persistRef.current = persist;
  }, [persist]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') {
        setPaused(true);
        persistRef.current(true);
      }
    });
    const onHide = () => persistRef.current(true);
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('pagehide', onHide);
    return () => {
      sub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('pagehide', onHide);
      persistRef.current(true); // screen is closing: save time and board
    };
  }, []);

  useEffect(() => {
    persist();
  }, [board, notes, hintsUsed, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  // save the running time every 5 seconds as a safety net (e.g. if the app is killed)
  useEffect(() => {
    if (elapsed > 0 && elapsed % 5 === 0) persist();
  }, [elapsed]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- online "solved by" count ------------------------------------------
  useEffect(() => {
    let live = true;
    solvedByCount(key).then((n) => live && setSolvedBy(n));
    return () => {
      live = false;
    };
  }, [key, finished]);

  const wrong = useMemo(() => {
    const s = new Set<number>();
    board.forEach((v, i) => {
      if (v && !givens[i] && v !== solution[i]) s.add(i);
    });
    return s;
  }, [board, givens, solution]);

  const remaining = useMemo(() => {
    const r = new Array(10).fill(9);
    board.forEach((v, i) => {
      if (v && v === solution[i]) r[v]--;
    });
    return r;
  }, [board, solution]);

  const pushHistory = () => setHistory((h) => [...h.slice(-199), { board, notes }]);

  const complete = useCallback(
    (revealed: boolean, hints: number = hintsUsed) => {
      const seconds = elapsed;
      const points = revealed ? 0 : pointsFor(level, seconds, hints, mistakes);
      setFinished({ revealed, points, seconds });
      setSelected(null);
      setPaused(false);
      finishPuzzle(key, { seconds, points, revealed });
      saveGame(key, null);
      tap(revealed ? 'medium' : 'success');
      if (!revealed) {
        // totals include this solve (best score per puzzle)
        const prev = state.results[key];
        const best = Math.max(prev?.points ?? 0, points);
        const total = totalPoints(state.results) - (prev?.points ?? 0) + best;
        const solved = solvedCount(state.results) + (prev?.solved ? 0 : 1);
        reportSolve({
          playerId: state.playerId,
          name: state.playerName,
          puzzleKey: key,
          seconds,
          points: best,
          totalPoints: total,
          totalSolved: solved,
        }).then(() => solvedByCount(key).then(setSolvedBy));
      }
    },
    [level, hintsUsed, mistakes, finishPuzzle, key, saveGame, state.results, state.playerId, state.playerName, elapsed],
  );

  const checkDone = (b: number[], hints?: number) => {
    if (b.every((v, i) => v === solution[i])) complete(false, hints);
  };

  const input = (d: number) => {
    if (finished || paused || selected == null || givens[selected]) return;
    const i = selected;
    tap();
    setHintText(null);
    if (notesMode) {
      if (board[i]) return;
      pushHistory();
      const n = notes.slice();
      n[i] ^= 1 << (d - 1);
      setNotes(n);
      return;
    }
    pushHistory();
    const b = board.slice();
    if (b[i] === d) {
      b[i] = 0;
      setBoard(b);
      return;
    }
    b[i] = d;
    if (d !== solution[i]) {
      setMistakes((m) => m + 1);
      tap('error');
    } else {
      // reward the correct number; rows, columns and boxes it completes get a wave
      const units = [UNITS[ROW_OF[i]], UNITS[9 + COL_OF[i]], UNITS[18 + BOX_OF[i]]].filter((u) =>
        u.every((k) => b[k] === solution[k]),
      );
      setCelebrate({ id: Date.now(), cell: i, units });
      if (units.length) tap('success');
      if (state.autoRemoveNotes) {
        const n = notes.slice();
        n[i] = 0;
        for (const p of PEERS[i]) n[p] &= ~(1 << (d - 1));
        setNotes(n);
      }
    }
    setBoard(b);
    checkDone(b);
  };

  const erase = () => {
    if (finished || paused || selected == null || givens[selected]) return;
    if (!board[selected] && !notes[selected]) return;
    pushHistory();
    const b = board.slice();
    const n = notes.slice();
    b[selected] = 0;
    n[selected] = 0;
    setBoard(b);
    setNotes(n);
  };

  const undo = () => {
    if (finished || paused || !history.length) return;
    const last = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setBoard(last.board);
    setNotes(last.notes);
  };

  const hint = () => {
    if (finished || paused) return;
    if (hintsUsed >= HINTS_PER_GAME) {
      setHintText('No hints left for this puzzle. Try notes, or use Solve from the menu.');
      return;
    }
    const h = findHint(board, solution);
    if (!h) return;
    pushHistory();
    const b = board.slice();
    b[h.cell] = h.digit;
    const n = notes.slice();
    n[h.cell] = 0;
    for (const p of PEERS[h.cell]) n[p] &= ~(1 << (h.digit - 1));
    setBoard(b);
    setNotes(n);
    setHintsUsed((x) => x + 1);
    setSelected(h.cell);
    setFlashCell(h.cell);
    setTimeout(() => setFlashCell(null), 1200);
    setHintText(`Hint ${hintsUsed + 1} of ${HINTS_PER_GAME} (−15% points): ${h.reason}`);
    tap('medium');
    checkDone(b, hintsUsed + 1);
  };

  const doReset = () => {
    setConfirm(null);
    setBoard(puzzle.slice());
    setNotes(new Array(81).fill(0));
    setHistory([]);
    setElapsed(0);
    setMistakes(0);
    setSelected(null);
    setHintText(null);
    setPaused(false);
  };

  const doSolve = () => {
    setConfirm(null);
    setBoard(solution.slice());
    setNotes(new Array(81).fill(0));
    complete(true);
  };

  // keyboard support (web / tablets with keyboards)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '9') input(Number(e.key));
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') erase();
      else if (e.key === 'n' || e.key === 'N') setNotesMode((m) => !m);
      else if (e.key === ' ') setPaused((p) => !p);
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        setSelected((s) => {
          const cur = s ?? 40;
          const r = Math.floor(cur / 9);
          const col = cur % 9;
          if (e.key === 'ArrowUp') return ((r + 8) % 9) * 9 + col;
          if (e.key === 'ArrowDown') return ((r + 1) % 9) * 9 + col;
          if (e.key === 'ArrowLeft') return r * 9 + ((col + 8) % 9);
          return r * 9 + ((col + 1) % 9);
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const nextTarget = (() => {
    if (game + 1 < L.games) return { level, game: game + 1 };
    if (level < GOD_LEVEL) {
      if (level + 1 === GOD_LEVEL && !isGodPurchased(state.purchases, set)) return null;
      return { level: level + 1, game: 0 };
    }
    return null;
  })();

  const goHome = () => {
    setPaused(true);
    persist();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const tools: { icon: IconName; label: string; onPress: () => void; active?: boolean; badge?: string }[] = [
    { icon: 'arrow-undo-outline', label: 'Undo', onPress: undo },
    { icon: 'backspace-outline', label: 'Erase', onPress: erase },
    { icon: notesMode ? 'pencil' : 'pencil-outline', label: notesMode ? 'Notes on' : 'Notes', onPress: () => setNotesMode((m) => !m), active: notesMode },
    { icon: 'bulb-outline', label: 'Hint', onPress: hint, badge: String(HINTS_PER_GAME - hintsUsed) },
  ];

  return (
    <Screen scroll style={{ gap: 12, paddingTop: 8 }}>
      {/* header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ width: 80 }}>
          <IconButton icon="chevron-back" label="Back" onPress={goHome} />
        </View>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <T style={{ fontWeight: '700', color: god ? c.gold : c.text }}>
            {god ? 'GOD' : L.name} · {game + 1}/{L.games}
          </T>
          <T v="small">
            {god ? godName(set) : realmName(set)} · mistakes {mistakes}
          </T>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <ThemeToggle />
          {finished ? (
            <View style={{ width: 40 }} />
          ) : (
            <IconButton icon={paused ? 'play' : 'pause'} label={paused ? 'Resume' : 'Pause'} onPress={() => setPaused((p) => !p)} />
          )}
        </View>
      </View>

      {/* timer row */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <T style={{ fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] }} accessibilityLabel={`Time ${formatTime(elapsed)}`}>
          {formatTime(elapsed)}
        </T>
      </View>

      {/* board */}
      <View>
        <Board
          board={board}
          givens={givens}
          notes={notes}
          selected={selected}
          wrong={wrong}
          highlightSame={state.highlightSame}
          flashCell={flashCell}
          celebrate={celebrate}
          onSelect={(i) => !finished && !paused && setSelected(i)}
        />
        {paused && !finished ? (
          <Pressable
            onPress={() => setPaused(false)}
            accessibilityRole="button"
            accessibilityLabel="Resume"
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 14,
              backgroundColor: c.surface,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              borderWidth: 2,
              borderColor: c.lineStrong,
            }}
          >
            <Ionicons name="pause-circle-outline" size={56} color={c.accent} />
            <T v="h2">Paused at {formatTime(elapsed)}</T>
            <T v="muted">Tap to resume</T>
          </Pressable>
        ) : null}
      </View>

      <View style={{ minHeight: 22 }}>
        {hintText ? (
          <T v="small" style={{ textAlign: 'center', color: c.text }}>
            {hintText}
          </T>
        ) : solvedBy != null ? (
          <T v="small" style={{ textAlign: 'center' }}>
            Solved by {solvedBy.toLocaleString('en-IN')} {solvedBy === 1 ? 'player' : 'players'} so far
          </T>
        ) : null}
      </View>

      {finished ? (
        <View style={{ gap: 10, alignItems: 'stretch' }}>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <T v="h2">{finished.revealed ? 'Solution shown' : god ? `${godName(set)} falls. Godlike.` : 'Solved!'}</T>
            <T v="muted" style={{ textAlign: 'center' }}>
              {finished.revealed
                ? 'Solve was used, so this puzzle gives no points. The next puzzle is open.'
                : `${formatTime(finished.seconds)} · ${finished.points} points` +
                  (hintsUsed ? ` · ${hintsUsed} ${hintsUsed === 1 ? 'hint' : 'hints'} (−${hintsUsed * 15}%)` : ' · no hints') +
                  ` · ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}`}
            </T>
          </View>
          {nextTarget ? (
            <Button label="Next puzzle" icon="arrow-forward" onPress={() => router.setParams({ level: String(nextTarget.level), game: String(nextTarget.game) })} />
          ) : null}
          <Button label="Back to levels" kind="secondary" onPress={() => router.replace('/')} />
        </View>
      ) : (
        <>
          {/* tools */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {tools.map((t) => (
              <Pressable
                key={t.label}
                onPress={t.onPress}
                accessibilityRole="button"
                accessibilityLabel={t.label}
                style={({ pressed }) => ({ alignItems: 'center', padding: 6, minWidth: 64, opacity: pressed ? 0.6 : 1 })}
              >
                <View>
                  <Ionicons name={t.icon} size={26} color={t.active ? c.accent : c.text} />
                  {t.badge !== undefined ? (
                    <View
                      style={{
                        position: 'absolute',
                        top: -4,
                        right: -10,
                        minWidth: 18,
                        height: 18,
                        borderRadius: 9,
                        backgroundColor: hintsUsed >= HINTS_PER_GAME ? c.textMuted : c.accent,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ color: c.accentText, fontSize: 11, fontWeight: '700' }}>{t.badge}</Text>
                    </View>
                  ) : null}
                </View>
                <T v="small" style={{ marginTop: 4, color: t.active ? c.accent : c.textMuted }}>
                  {t.label}
                </T>
              </Pressable>
            ))}
          </View>

          {/* number pad */}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
              const left = remaining[d];
              return (
                <Pressable
                  key={d}
                  onPress={() => input(d)}
                  disabled={left === 0 && !notesMode}
                  accessibilityRole="button"
                  accessibilityLabel={`Number ${d}, ${left} left`}
                  style={({ pressed }) => ({
                    flex: 1,
                    height: 64,
                    borderRadius: 12,
                    backgroundColor: pressed ? c.accentSoft : c.surface,
                    borderWidth: 1,
                    borderColor: c.line,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: left === 0 && !notesMode ? 0.25 : 1,
                  })}
                >
                  <Text style={{ fontSize: notesMode ? 20 : 26, color: notesMode ? c.textMuted : c.accent, fontWeight: '500' }}>{d}</Text>
                  <Text style={{ fontSize: 10, color: c.textMuted }}>{left}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12 }}>
            <Button label="Reset" kind="ghost" icon="refresh" onPress={() => setConfirm('reset')} />
            <Button label="Solve" kind="ghost" icon="sparkles-outline" onPress={() => setConfirm('solve')} />
          </View>
          <T v="small" style={{ textAlign: 'center', marginTop: -8 }}>
            {"Each hint costs 15% of this puzzle's points. Solve gives no points."}
          </T>
        </>
      )}

      <Dialog
        visible={confirm === 'reset'}
        title="Start this puzzle again?"
        message="Your numbers, notes, timer and mistakes are cleared. Hints you already used stay used."
        onClose={() => setConfirm(null)}
        actions={[
          { label: 'Reset', kind: 'danger', onPress: doReset },
          { label: 'Cancel', kind: 'ghost', onPress: () => setConfirm(null) },
        ]}
      />
      <Dialog
        visible={confirm === 'solve'}
        title="Let the app solve it?"
        message="Solve is the biggest help, so you will get no points for this puzzle. The whole board is filled in and the next puzzle still opens."
        onClose={() => setConfirm(null)}
        actions={[
          { label: 'Show solution', kind: 'primary', onPress: doSolve },
          { label: 'Keep trying', kind: 'ghost', onPress: () => setConfirm(null) },
        ]}
      />
    </Screen>
  );
}
