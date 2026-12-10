import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';
import { dark, light, type Palette } from '../theme';
import { recordResult, type PuzzleKey, type Results } from './rules';

const STORAGE_KEY = 'ascend.v1';

export type ThemePref = 'system' | 'light' | 'dark';

/** A game that was left before finishing, so it can be resumed. */
export interface SavedGame {
  board: number[];
  notes: number[]; // bitmask per cell
  elapsed: number;
  hintsUsed: number;
  mistakes: number;
}

export interface PersistedState {
  playerId: string;
  playerName: string;
  onboarded: boolean;
  themePref: ThemePref;
  currentSet: number;
  results: Results;
  saved: Record<PuzzleKey, SavedGame>;
  purchases: Record<string, boolean>;
  highlightSame: boolean;
  autoRemoveNotes: boolean;
}

const newId = () =>
  'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

const initial = (): PersistedState => ({
  playerId: newId(),
  playerName: '',
  onboarded: false,
  themePref: 'system',
  currentSet: 0,
  results: {},
  saved: {},
  purchases: {},
  highlightSame: true,
  autoRemoveNotes: true,
});

interface Store {
  ready: boolean;
  state: PersistedState;
  colors: Palette;
  update: (fn: (s: PersistedState) => PersistedState) => void;
  finishPuzzle: (key: PuzzleKey, outcome: { seconds: number; points: number; revealed: boolean }) => void;
  /** `immediate` also writes to storage right now (used when the app or page is closing). */
  saveGame: (key: PuzzleKey, g: SavedGame | null, immediate?: boolean) => void;
  resetAll: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<PersistedState>(initial);
  const scheme = useColorScheme();
  const writeChain = useRef<Promise<void>>(Promise.resolve());
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          setState((s) => ({ ...s, ...parsed }));
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  // Save every change right away (writes are chained so they land in order).
  // A debounce here lost results when the app was closed right after a solve.
  useEffect(() => {
    if (!ready) return;
    const json = JSON.stringify(state);
    writeChain.current = writeChain.current
      .then(() => AsyncStorage.setItem(STORAGE_KEY, json))
      .catch(() => {});
  }, [state, ready]);

  const update = useCallback((fn: (s: PersistedState) => PersistedState) => setState(fn), []);

  const finishPuzzle: Store['finishPuzzle'] = useCallback((key, outcome) => {
    setState((s) => {
      const saved = { ...s.saved };
      delete saved[key];
      return { ...s, saved, results: { ...s.results, [key]: recordResult(s.results[key], outcome) } };
    });
  }, []);

  const saveGame: Store['saveGame'] = useCallback((key, g, immediate) => {
    const apply = (st: PersistedState): PersistedState => {
      const saved = { ...st.saved };
      if (g) saved[key] = g;
      else delete saved[key];
      return { ...st, saved };
    };
    if (immediate) {
      // React may not get to re-render before the app or tab closes, so write now
      const next = apply(stateRef.current);
      stateRef.current = next;
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    }
    setState(apply);
  }, []);

  const resetAll = useCallback(() => {
    setState((s) => ({ ...initial(), playerId: s.playerId, playerName: s.playerName, onboarded: true, purchases: s.purchases }));
  }, []);

  const mode = state.themePref === 'system' ? (scheme === 'dark' ? 'dark' : 'light') : state.themePref;
  const colors = mode === 'dark' ? dark : light;

  const value = useMemo(
    () => ({ ready, state, colors, update, finishPuzzle, saveGame, resetAll }),
    [ready, state, colors, update, finishPuzzle, saveGame, resetAll],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
export const useColors = () => useStore().colors;
