import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { buyGodLevel, PURCHASE_MODE } from '../services/purchases';
import { godName, godPrice, godProductId, realmName } from '../state/rules';
import { useStore } from '../state/store';
import { Dialog, T, tap } from './ui';

export function GodPurchaseDialog({
  set,
  visible,
  onClose,
  onUnlocked,
}: {
  set: number;
  visible: boolean;
  onClose: () => void;
  onUnlocked: () => void;
}) {
  const { update, colors } = useStore();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const price = godPrice(set);

  const buy = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    const r = await buyGodLevel(set);
    setBusy(false);
    if (r.ok) {
      tap('success');
      update((s) => ({ ...s, purchases: { ...s.purchases, [godProductId(set)]: true } }));
      onUnlocked();
    } else {
      setNote(r.message ?? 'Purchase did not go through. You were not charged.');
    }
  };

  return (
    <Dialog
      visible={visible}
      onClose={busy ? () => {} : onClose}
      title={`Unlock GOD level · ₹${price}`}
      message={
        set === 0
          ? `${godName(set)} guards ${realmName(set)}: three of the hardest Sudoku puzzles we could find, beyond every textbook technique. One-time purchase, yours forever.`
          : `${godName(set)} guards ${realmName(set)} with three brand-new GOD puzzles, different from every other realm. One-time purchase of ₹${price}.`
      }
      actions={[
        { label: busy ? 'Please wait…' : `Unlock for ₹${price}`, onPress: buy, kind: 'gold' },
        { label: 'Not now', onPress: onClose, kind: 'ghost' },
      ]}
    >
      <View style={{ marginTop: 12, gap: 6 }}>
        {busy ? <ActivityIndicator color={colors.gold} /> : null}
        {PURCHASE_MODE === 'test' ? (
          <T v="small">Test mode: no money is charged while the app is in development.</T>
        ) : null}
        {note ? <T v="small" style={{ color: colors.error }}>{note}</T> : null}
      </View>
    </Dialog>
  );
}
