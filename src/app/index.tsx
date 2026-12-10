import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { GodPurchaseDialog } from '../components/GodPurchase';
import { Button, Card, Dialog, IconButton, Progress, Screen, T } from '../components/ui';
import {
  allSetsCleared,
  canStartNextSet,
  GOD_LEVEL,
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
  const [nextOpen, setNextOpen] = useState(false);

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
            All sets unlocked
          </T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {Array.from({ length: SET_COUNT }, (_, s) => (
              <Pressable
                key={s}
                onPress={() => setViewSet(s)}
                accessibilityRole="button"
                accessibilityLabel={`Set ${s + 1}`}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 20,
                  backgroundColor: s === set ? c.accent : c.surfaceAlt,
                }}
              >
                <T style={{ color: s === set ? c.accentText : c.text, fontWeight: '600' }}>Set {s + 1}</T>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="h2">Set {set + 1}</T>
        <View style={{ flexDirection: 'row', gap: 5 }} accessibilityLabel={`Set ${set + 1} of ${SET_COUNT}`}>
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
        return (
          <Card
            key={L.id}
            onPress={() => openLevel(L.id)}
            accessibilityLabel={`${L.name} level, ${done} of ${L.games} done${unlocked ? '' : ', locked'}`}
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
                  {!unlocked ? (
                    <Ionicons name="lock-closed" size={16} color={c.textMuted} />
                  ) : god && !owned ? (
                    <View style={{ backgroundColor: c.gold, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <T style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>₹{godPrice(set)}</T>
                    </View>
                  ) : (
                    <T v="small">
                      {done}/{L.games}
                    </T>
                  )}
                </View>
                <T v="small" numberOfLines={1}>
                  {L.blurb}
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
        <Button label={`Start set ${state.currentSet + 2}`} kind="secondary" icon="arrow-forward" onPress={() => setNextOpen(true)} />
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
        visible={nextOpen}
        title={`Move on to set ${state.currentSet + 2}?`}
        message={`You will see one set at a time, so set ${state.currentSet + 1} will be hidden until you clear all ${SET_COUNT} sets. Then every set opens for replay. The new set's GOD level costs ₹${godPrice(state.currentSet + 1)}.`}
        onClose={() => setNextOpen(false)}
        actions={[
          {
            label: `Start set ${state.currentSet + 2}`,
            kind: 'primary',
            onPress: () => {
              setNextOpen(false);
              update((s) => ({ ...s, currentSet: Math.min(SET_COUNT - 1, s.currentSet + 1) }));
              setViewSet(state.currentSet + 1);
            },
          },
          { label: 'Stay here', onPress: () => setNextOpen(false), kind: 'ghost' },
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
