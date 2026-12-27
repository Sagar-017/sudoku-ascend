import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Button, Card, IconButton, Screen, T, ThemeToggle } from '../../../components/ui';
import {
  formatTime,
  GOD_LEVEL,
  godName,
  isGameUnlocked,
  isGodPurchased,
  isLevelUnlocked,
  isSetOpen,
  LEVELS,
  puzzleKey,
  realmName,
} from '../../../state/rules';
import { useStore } from '../../../state/store';

export default function LevelScreen() {
  const params = useLocalSearchParams<{ set: string; level: string }>();
  const set = Number(params.set);
  const level = Number(params.level);
  const { state, colors: c } = useStore();
  const L = LEVELS[level - 1];
  const god = level === GOD_LEVEL;

  const allowed =
    !!L &&
    Number.isInteger(set) &&
    isSetOpen(state.results, state.currentSet, set) &&
    isLevelUnlocked(state.results, set, level) &&
    (!god || isGodPurchased(state.purchases, set));

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!allowed) {
    return (
      <Screen>
        <T v="h2">This level is locked</T>
        <T v="muted">Finish the earlier levels first.</T>
        <Button label="Back to home" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <IconButton icon="chevron-back" label="Back" onPress={goBack} />
        <T v="label" style={{ flex: 1 }}>
          {realmName(set)}
        </T>
        <ThemeToggle />
      </View>
      <View>
        <T v="title" style={god ? { color: c.gold } : undefined}>
          {god ? 'GOD LEVEL' : L.name}
        </T>
        {god ? (
          <T v="h2" style={{ color: c.gold, marginTop: 2 }}>
            {godName(set)}
          </T>
        ) : null}
        <T v="muted" style={{ marginTop: 4 }}>
          {L.blurb}
        </T>
        <T v="small" style={{ marginTop: 6 }}>
          Base {L.base} points · par time {formatTime(L.parSeconds)}
        </T>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {Array.from({ length: L.games }, (_, g) => {
          const key = puzzleKey(set, level, g);
          const r = state.results[key];
          const unlocked = isGameUnlocked(state.results, set, level, g);
          const inProgress = !!state.saved[key];
          return (
            <Card
              key={g}
              disabled={!unlocked}
              onPress={() => router.push(`/play/${set}/${level}/${g}`)}
              accessibilityLabel={`Puzzle ${g + 1}${r?.solved ? ', solved' : r?.revealed ? ', revealed' : ''}${unlocked ? '' : ', locked'}`}
              style={{
                width: '30%',
                flexGrow: 1,
                minWidth: 96,
                alignItems: 'center',
                paddingVertical: 18,
                opacity: unlocked ? 1 : 0.45,
                borderColor: r?.solved ? c.success : god ? c.gold : c.line,
              }}
            >
              <T style={{ fontSize: 24, fontWeight: '700', color: god ? c.gold : c.text }}>{g + 1}</T>
              <View style={{ height: 22, justifyContent: 'center', marginTop: 4 }}>
                {r?.solved ? (
                  <T v="small" style={{ color: c.success }}>
                    {formatTime(r.bestTime)} · {r.points}
                  </T>
                ) : r?.revealed ? (
                  <T v="small">Revealed</T>
                ) : inProgress ? (
                  <T v="small" style={{ color: c.accent }}>
                    In progress
                  </T>
                ) : !unlocked ? (
                  <Ionicons name="lock-closed" size={14} color={c.textMuted} />
                ) : (
                  <T v="small">New</T>
                )}
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
