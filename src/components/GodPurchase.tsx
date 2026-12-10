import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { buyGodLevel, PURCHASE_MODE } from '../services/purchases';
import { godPrice, godProductId } from '../state/rules';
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
          ? 'Three of the hardest Sudoku puzzles we could find. They need techniques beyond the textbook. One-time purchase, yours forever.'
          : `Three new GOD puzzles for set ${set + 1}. One-time purchase of ₹${price}.`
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
