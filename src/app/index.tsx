import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { GodPurchaseDialog } from '../components/GodPurchase';
import { Button, Card, Dialog, IconButton, Progress, Screen, T, ThemeToggle } from '../components/ui';
import {
  allSetsCleared,
  canStartNextSet,
  GOD_LEVEL,
  godName,
  godPrice,
  isGameUnlocked,
  isDone,
  isGodPurchased,
  isLevelUnlocked,
  isSetCleared,
  levelDoneCount,
  LEVELS,
  puzzleKey,
  rankFor,
  realmName,
  REALMS,
  SET_COUNT,
  totalPoints,
} from '../state/rules';
import { useStore } from '../state/store';

export default function Home() {
  const { state, update, colors: c } = useStore();
  const everything = allSetsCleared(state.results);
  const [viewSet, setViewSet] = useState(state.currentSet);
  const set = everything ? viewSet : state.currentSet;
  const points = totalPoints(state.results);
  const rank = rankFor(points);
  const [buyOpen, setBuyOpen] = useState(false);
  const [lockedMsg, setLockedMsg] = useState<string | null>(null);
  const [travelTo, setTravelTo] = useState<number | null>(null); // realm being travelled to
  const [travelOpen, setTravelOpen] = useState(false);

  // the next puzzle to play in this set: first unlocked, unfinished game (GOD only if owned)
  const next = (() => {
    for (const L of LEVELS) {
      if (L.id === GOD_LEVEL && !isGodPurchased(state.purchases, set)) continue;
      for (let g = 0; g < L.games; g++) {
        if (isGameUnlocked(state.results, set, L.id, g) && !isDone(state.results[puzzleKey(set, L.id, g)])) {
          return { level: L.id, game: g, resume: !!state.saved[puzzleKey(set, L.id, g)] };
        }
      }
    }
    return null;
  })();

  const openLevel = (level: number) => {
    if (!isLevelUnlocked(state.results, set, level)) {
      setLockedMsg(`Finish all ${LEVELS[level - 2].name} puzzles to open ${LEVELS[level - 1].name}.`);
      return;
    }
    if (level === GOD_LEVEL && !isGodPurchased(state.purchases, set)) {
      setBuyOpen(true);
      return;
    }
    router.push(`/level/${set}/${level}`);
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <T v="label">Sudoku</T>
          <T v="title">Ascend</T>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <ThemeToggle />
          <IconButton icon="podium-outline" label="Stats and ranking" onPress={() => router.push('/stats')} />
          <IconButton icon="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
        </View>
      </View>

      <Card onPress={() => router.push('/stats')} accessibilityLabel="Your rank">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 10 }}>
          <View>
            <T v="small">{state.playerName ? `Hi ${state.playerName}` : 'Your rank'}</T>
            <T v="h2">{rank.name}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T v="h2" style={{ color: c.accent }}>
              {points.toLocaleString('en-IN')}
            </T>
            <T v="small">points</T>
          </View>
        </View>
        <Progress value={rank.progress} />
        <T v="small" style={{ marginTop: 6 }}>
          {rank.next ? `${rank.toNext.toLocaleString('en-IN')} points to ${rank.next}` : 'Highest rank reached'}
        </T>
      </Card>

      {everything ? (
        <View>
          <T v="label" style={{ marginBottom: 8 }}>
            Every realm is open
          </T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {Array.from({ length: SET_COUNT }, (_, s) => (
              <Pressable
                key={s}
                onPress={() => setViewSet(s)}
                accessibilityRole="button"
                accessibilityLabel={realmName(s)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 20,
                  backgroundColor: s === set ? c.accent : c.surfaceAlt,
                }}
              >
                <T style={{ color: s === set ? c.accentText : c.text, fontWeight: '600' }}>{realmName(s)}</T>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T v="label">Realm</T>
          <T v="title" style={{ fontSize: 26 }}>
            {realmName(set)}
          </T>
          <T v="small">{REALMS[set]?.tagline}</T>
        </View>
        <View style={{ flexDirection: 'row', gap: 5, paddingBottom: 6 }} accessibilityLabel={`Realm ${set + 1} of ${SET_COUNT}`}>
          {Array.from({ length: SET_COUNT }, (_, s) => (
            <View
              key={s}
              style={{
                width: s === set ? 16 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: isSetCleared(state.results, s) ? c.success : s === set ? c.accent : c.line,
              }}
            />
          ))}
        </View>
      </View>

      {LEVELS.map((L) => {
        const unlocked = isLevelUnlocked(state.results, set, L.id);
        const done = levelDoneCount(state.results, set, L.id);
        const god = L.id === GOD_LEVEL;
        const owned = god && isGodPurchased(state.purchases, set);
        const tint = god ? c.gold : c.accent;
        const left = L.games - done;
        const nextName = L.id < GOD_LEVEL ? (L.id + 1 === GOD_LEVEL ? 'GOD LEVEL' : (LEVELS as readonly { name: string }[])[L.id].name) : null;
        const status = !unlocked
          ? `${L.games} puzzles · finish ${(LEVELS as readonly { name: string }[])[L.id - 2]?.name} to unlock`
          : done === L.games
            ? god
              ? `${godName(set)} defeated`
              : 'Complete'
            : god
              ? owned
                ? `${godName(set)} · ${left} to go`
                : `Face ${godName(set)} · ${L.games} puzzles`
              : `${left} more to unlock ${nextName}`;
        return (
          <Card
            key={L.id}
            onPress={() => openLevel(L.id)}
            accessibilityLabel={`${L.name} level, ${done} of ${L.games} done, ${status}${unlocked ? '' : ', locked'}`}
            style={[
              { opacity: unlocked ? 1 : 0.55 },
              god && { borderColor: c.gold, backgroundColor: unlocked ? c.goldSoft : c.surface },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: done === L.games ? c.success : god ? c.gold : c.accentSoft,
                }}
              >
                {done === L.games ? (
                  <Ionicons name="checkmark" size={22} color="#fff" />
                ) : god ? (
                  <Ionicons name="flash" size={20} color="#fff" />
                ) : (
                  <T style={{ fontWeight: '700', color: c.accent }}>{L.id}</T>
                )}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <T style={{ fontWeight: '600', fontSize: 17, color: god ? c.gold : c.text }}>
                    {god ? 'GOD LEVEL' : L.name}
                  </T>
                  {god && !owned ? (
                    <View style={{ backgroundColor: c.gold, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <T style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>₹{godPrice(set)}</T>
                    </View>
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {!unlocked ? <Ionicons name="lock-closed" size={14} color={c.textMuted} /> : null}
                      <T v="small">
                        {done}/{L.games}
                      </T>
                    </View>
                  )}
                </View>
                <T
                  v="small"
                  numberOfLines={1}
                  style={unlocked && done < L.games ? { color: god ? c.gold : c.accent, fontWeight: '600' } : undefined}
                >
                  {status}
                </T>
                <Progress value={done / L.games} color={tint} />
              </View>
            </View>
          </Card>
        );
      })}

      {next ? (
        <Button
          label={next.resume ? 'Resume puzzle' : `Play ${LEVELS[next.level - 1].name} #${next.game + 1}`}
          icon="play"
          onPress={() => router.push(`/play/${set}/${next.level}/${next.game}`)}
        />
      ) : null}

      {!everything && canStartNextSet(state.results, state.currentSet) ? (
        <Button
          label={`Travel to ${realmName(state.currentSet + 1)}`}
          kind="secondary"
          icon="compass-outline"
          onPress={() => {
            setTravelTo(state.currentSet + 1);
            setTravelOpen(true);
          }}
        />
      ) : null}

      <GodPurchaseDialog
        set={set}
        visible={buyOpen}
        onClose={() => setBuyOpen(false)}
        onUnlocked={() => {
          setBuyOpen(false);
          router.push(`/level/${set}/${GOD_LEVEL}`);
        }}
      />
      <Dialog
        visible={!!lockedMsg}
        title="Locked"
        message={lockedMsg ?? ''}
        onClose={() => setLockedMsg(null)}
        actions={[{ label: 'OK', onPress: () => setLockedMsg(null), kind: 'primary' }]}
      />
      <Dialog
        visible={travelOpen}
        title={`Travel to ${realmName(travelTo ?? 0)}?`}
        message={`A new realm with ${LEVELS.reduce((a, L) => a + L.games, 0)} fresh puzzles. ${realmName((travelTo ?? 1) - 1)} rests until you have cleared all ${SET_COUNT} realms, then every realm opens for replay. Its GOD level, ${godName(travelTo ?? 0)}, costs ₹${godPrice(travelTo ?? 0)}.`}
        onClose={() => setTravelOpen(false)}
        actions={[
          {
            label: `Travel to ${realmName(travelTo ?? 0)}`,
            kind: 'primary',
            onPress: () => {
              const target = travelTo ?? state.currentSet + 1;
              setTravelOpen(false);
              update((s) => ({ ...s, currentSet: Math.min(SET_COUNT - 1, Math.max(s.currentSet, target)) }));
              setViewSet(target);
            },
          },
          { label: 'Stay here', onPress: () => setTravelOpen(false), kind: 'ghost' },
        ]}
      />

      <Onboarding
        visible={!state.onboarded}
        onDone={(name) => update((s) => ({ ...s, playerName: name.trim().slice(0, 20), onboarded: true }))}
      />
    </Screen>
  );
}

function Onboarding({ visible, onDone }: { visible: boolean; onDone: (name: string) => void }) {
  const c = useStore().colors;
  const [name, setName] = useState('');
  return (
    <Dialog
      visible={visible}
      title="Welcome to Ascend"
      message="Calm Sudoku in 5 levels, from gentle to GOD. Pick a name for the ranking (you can change it later)."
      onClose={() => {}}
      actions={[{ label: 'Start playing', kind: 'primary', onPress: () => onDone(name) }]}
    >
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Your name"
        placeholderTextColor={c.textMuted}
        maxLength={20}
        autoCapitalize="words"
        accessibilityLabel="Your name"
        style={{
          marginTop: 14,
          borderWidth: 1,
          borderColor: c.line,
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: 12,
          fontSize: 16,
          color: c.text,
          backgroundColor: c.bg,
        }}
      />
    </Dialog>
  );
}
