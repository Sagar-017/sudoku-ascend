import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Card, IconButton, Progress, Screen, T } from '../components/ui';
import { isOnline, leaderboard, myPosition, syncPlayer, type LeaderRow } from '../services/backend';
import {
  formatTime,
  LEVELS,
  RANKS,
  rankFor,
  SET_COUNT,
  solvedCount,
  totalPoints,
} from '../state/rules';
import { useStore } from '../state/store';

export default function Stats() {
  const { state, colors: c } = useStore();
  const points = totalPoints(state.results);
  const rank = rankFor(points);
  const solved = solvedCount(state.results);
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  const [pos, setPos] = useState<number | null>(null);
  const [loading, setLoading] = useState(isOnline());

  useEffect(() => {
    if (!isOnline()) return;
    (async () => {
      await syncPlayer(state.playerId, state.playerName, points, solved);
      const [r, p] = await Promise.all([leaderboard(50), myPosition(points)]);
      setRows(r);
      setPos(p);
      setLoading(false);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const perLevel = useMemo(
    () =>
      LEVELS.map((L) => {
        let n = 0;
        let best = 0;
        let sum = 0;
        for (const [k, r] of Object.entries(state.results)) {
          if (Number(k.split('-')[1]) !== L.id || !r.solved) continue;
          n++;
          sum += r.bestTime;
          best = best ? Math.min(best, r.bestTime) : r.bestTime;
        }
        return { L, n, best, avg: n ? sum / n : 0, total: L.games * SET_COUNT };
      }),
    [state.results],
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -8 }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T v="title">Stats</T>
      </View>

      <Card>
        <T v="label">Rank</T>
        <T v="title" style={{ color: c.accent, marginTop: 4 }}>
          {rank.name}
        </T>
        <T v="muted">
          {points.toLocaleString('en-IN')} points · {solved} {solved === 1 ? 'puzzle' : 'puzzles'} solved
          {pos ? ` · #${pos} worldwide` : ''}
        </T>
        <View style={{ marginTop: 12 }}>
          <Progress value={rank.progress} />
        </View>
        <T v="small" style={{ marginTop: 6 }}>
          {rank.next ? `${rank.toNext.toLocaleString('en-IN')} points to ${rank.next}` : 'You reached the top rank.'}
        </T>
      </Card>

      <T v="label">By level</T>
      <Card style={{ gap: 12 }}>
        {perLevel.map(({ L, n, best, avg, total }) => (
          <View key={L.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <T style={{ fontWeight: '600', color: L.id === 5 ? c.gold : c.text }}>{L.id === 5 ? 'GOD' : L.name}</T>
              <T v="small">
                {n}/{total} solved
              </T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T v="small">best {n ? formatTime(best) : '–'}</T>
              <T v="small">avg {n ? formatTime(avg) : '–'}</T>
            </View>
          </View>
        ))}
      </Card>

      <T v="label">Leaderboard</T>
      <Card style={{ gap: 10 }}>
        {!isOnline() ? (
          <T v="muted">
            The online ranking is not switched on yet. Your points and rank are saved on this phone. Once the free
            online service is connected, you will see other players here and how many people solved each puzzle.
          </T>
        ) : loading ? (
          <ActivityIndicator color={c.accent} />
        ) : !rows ? (
          <T v="muted">Could not reach the ranking right now. Check your internet and try again.</T>
        ) : rows.length === 0 ? (
          <T v="muted">No players yet. Be the first!</T>
        ) : (
          rows.map((r, i) => {
            const me = r.player_id === state.playerId;
            return (
              <View
                key={r.player_id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 8,
                  borderRadius: 10,
                  backgroundColor: me ? c.accentSoft : 'transparent',
                }}
              >
                <T style={{ width: 28, fontWeight: '700', color: i < 3 ? c.gold : c.textMuted }}>{i + 1}</T>
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: me ? '700' : '500' }} numberOfLines={1}>
                    {r.name}
                    {me ? ' (you)' : ''}
                  </T>
                  <T v="small">{rankFor(r.points).name}</T>
                </View>
                <T style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>{r.points.toLocaleString('en-IN')}</T>
              </View>
            );
          })
        )}
      </Card>

      <T v="label">How points work</T>
      <Card style={{ gap: 6 }}>
        <T v="muted">Each level has base points: Calm 100, Focus 200, Sharp 350, Master 600, GOD 1500.</T>
        <T v="muted">Finish at the par time to get the base. Faster gives up to double, slower down to half.</T>
        <T v="muted">Each hint costs 15%. Each wrong number costs 5% (at most 25%). Solve gives 0.</T>
        <T v="muted">Replaying keeps your best score for that puzzle.</T>
        <View style={{ marginTop: 8, gap: 2 }}>
          {RANKS.map((r) => (
            <T v="small" key={r.name} style={r.name === rank.name ? { color: c.accent, fontWeight: '700' } : undefined}>
              {r.name}: {r.min.toLocaleString('en-IN')}+
            </T>
          ))}
        </View>
      </Card>
    </Screen>
  );
}
