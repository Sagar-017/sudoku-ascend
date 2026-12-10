import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Switch, TextInput, View } from 'react-native';
import { Button, Card, Dialog, IconButton, Screen, T } from '../components/ui';
import { restorePurchases } from '../services/purchases';
import { useStore, type ThemePref } from '../state/store';

export default function Settings() {
  const { state, update, colors: c, resetAll } = useStore();
  const [name, setName] = useState(state.playerName);
  const [confirmReset, setConfirmReset] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const themes: { id: ThemePref; label: string }[] = [
    { id: 'system', label: 'Auto' },
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
  ];

  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <T style={{ flex: 1 }}>{label}</T>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: c.accent, false: c.line }}
        thumbColor="#fff"
        accessibilityLabel={label}
      />
    </View>
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -8 }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T v="title">Settings</T>
      </View>

      <T v="label">Appearance</T>
      <View style={{ flexDirection: 'row', backgroundColor: c.surfaceAlt, borderRadius: 14, padding: 4 }}>
        {themes.map((t) => {
          const on = state.themePref === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => update((s) => ({ ...s, themePref: t.id }))}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${t.label} theme`}
              style={{ flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: on ? c.surface : 'transparent' }}
            >
              <T style={{ fontWeight: on ? '700' : '500' }}>{t.label}</T>
            </Pressable>
          );
        })}
      </View>

      <T v="label">Gameplay</T>
      <Card style={{ gap: 14 }}>
        {toggle('Highlight same numbers', state.highlightSame, (v) => update((s) => ({ ...s, highlightSame: v })))}
        {toggle('Clear notes automatically', state.autoRemoveNotes, (v) => update((s) => ({ ...s, autoRemoveNotes: v })))}
      </Card>

      <T v="label">Your name in the ranking</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={20}
          placeholder="Your name"
          placeholderTextColor={c.textMuted}
          accessibilityLabel="Your name"
          style={{
            flex: 1,
            borderWidth: 1,
            borderColor: c.line,
            borderRadius: 12,
            paddingHorizontal: 14,
            fontSize: 16,
            color: c.text,
            backgroundColor: c.surface,
          }}
        />
        <Button
          label="Save"
          kind="secondary"
          onPress={() => {
            update((s) => ({ ...s, playerName: name.trim().slice(0, 20) }));
            setNote('Name saved.');
          }}
        />
      </View>

      <T v="label">Purchases</T>
      <Button
        label="Restore purchases"
        kind="secondary"
        icon="refresh"
        onPress={async () => {
          const owned = await restorePurchases(state.purchases);
          setNote(owned.length ? `Restored ${owned.length} GOD level${owned.length > 1 ? 's' : ''}.` : 'No purchases found.');
        }}
      />

      {note ? (
        <T v="small" style={{ textAlign: 'center' }}>
          {note}
        </T>
      ) : null}

      <T v="label">Progress</T>
      <Button label="Reset all progress" kind="ghost" icon="trash-outline" onPress={() => setConfirmReset(true)} />

      <T v="small" style={{ textAlign: 'center', marginTop: 12 }}>
        Ascend · no ads, ever · v1.0.0
      </T>

      <Dialog
        visible={confirmReset}
        title="Reset all progress?"
        message="Solved puzzles, points and saved games on this phone are cleared. Purchases are kept."
        onClose={() => setConfirmReset(false)}
        actions={[
          {
            label: 'Reset everything',
            kind: 'danger',
            onPress: () => {
              resetAll();
              setConfirmReset(false);
              setNote('Progress reset.');
            },
          },
          { label: 'Cancel', kind: 'ghost', onPress: () => setConfirmReset(false) },
        ]}
      />
    </Screen>
  );
}
