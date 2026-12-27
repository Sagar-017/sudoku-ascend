import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors, useStore } from '../state/store';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function tap(kind: 'light' | 'medium' | 'success' | 'error' = 'light') {
  if (Platform.OS === 'web') return;
  try {
    if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (kind === 'error') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    else Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // haptics are optional
  }
}

export function Screen({
  children,
  scroll = true,
  style,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right', 'bottom']}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.screen, style]} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screen, { flex: 1 }, style]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

type Variant = 'title' | 'h2' | 'body' | 'muted' | 'small' | 'label';
export function T({ v = 'body', style, ...rest }: TextProps & { v?: Variant; style?: StyleProp<TextStyle> }) {
  const c = useColors();
  const base: TextStyle =
    v === 'title'
      ? { fontSize: 30, fontWeight: '700', letterSpacing: -0.5, color: c.text }
      : v === 'h2'
        ? { fontSize: 19, fontWeight: '600', color: c.text }
        : v === 'muted'
          ? { fontSize: 15, color: c.textMuted, lineHeight: 21 }
          : v === 'small'
            ? { fontSize: 13, color: c.textMuted }
            : v === 'label'
              ? { fontSize: 12, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase', color: c.textMuted }
              : { fontSize: 16, color: c.text, lineHeight: 22 };
  return <Text {...rest} style={[base, style]} />;
}

export function Card({
  children,
  style,
  onPress,
  disabled,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const box: ViewStyle = { backgroundColor: c.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: c.line };
  if (!onPress) return <View style={[box, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [box, style, pressed && { opacity: 0.75, transform: [{ scale: 0.99 }] }]}
    >
      {children}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const bg =
    kind === 'primary' ? c.accent : kind === 'gold' ? c.gold : kind === 'danger' ? c.error : kind === 'secondary' ? c.surfaceAlt : 'transparent';
  const fg = kind === 'primary' ? c.accentText : kind === 'gold' || kind === 'danger' ? '#FFFFFF' : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
      <Text style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  size = 22,
  color,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  size?: number;
  color?: string;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.iconBtn, { backgroundColor: pressed ? c.surfaceAlt : 'transparent' }]}
    >
      <Ionicons name={icon} size={size} color={color ?? c.text} />
    </Pressable>
  );
}

export function Progress({ value, color }: { value: number; color?: string }) {
  const c = useColors();
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
      <View style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`, height: 6, backgroundColor: color ?? c.accent }} />
    </View>
  );
}

/** Cross-platform dialog (React Native's Alert does not work on web). */
export function Dialog({
  visible,
  title,
  message,
  children,
  actions,
  onClose,
}: {
  visible: boolean;
  title: string;
  message?: string;
  children?: React.ReactNode;
  actions: { label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold' }[];
  onClose: () => void;
}) {
  const c = useColors();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: c.overlay }]} onPress={onClose}>
        <Pressable style={[styles.dialog, { backgroundColor: c.surface }]} onPress={() => {}}>
          <T v="h2" style={{ marginBottom: 8 }}>
            {title}
          </T>
          {message ? <T v="muted">{message}</T> : null}
          {children}
          <View style={{ marginTop: 20, gap: 10 }}>
            {actions.map((a) => (
              <Button key={a.label} label={a.label} kind={a.kind ?? 'secondary'} onPress={a.onPress} />
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, paddingBottom: 40, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  button: {
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 400, borderRadius: 22, padding: 22 },
});

/** Small sun/moon button that flips between light and dark at any time. */
export function ThemeToggle() {
  const { colors, update } = useStore();
  const toDark = colors.mode === 'light';
  return (
    <IconButton
      icon={toDark ? 'moon-outline' : 'sunny-outline'}
      label={toDark ? 'Switch to dark mode' : 'Switch to light mode'}
      onPress={() => update((s) => ({ ...s, themePref: toDark ? 'dark' : 'light' }))}
    />
  );
}
