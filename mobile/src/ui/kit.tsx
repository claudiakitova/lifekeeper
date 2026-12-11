// The few building blocks every screen uses: text, cards, buttons, rows, chips and photo thumbnails.

import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { photoUri } from '../data/photos';
import { placeColor, space, type, useColors } from './theme';

type Kind = keyof typeof type;

export function T({
  kind = 'body',
  soft,
  style,
  children,
  lines,
}: {
  kind?: Kind;
  soft?: boolean;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  lines?: number;
}) {
  const c = useColors();
  return (
    <Text numberOfLines={lines} style={[type[kind], { color: soft ? c.soft : c.ink }, style]}>
      {children}
    </Text>
  );
}

/**
 * A screen that scrolls. A tab's screen sits above the tab bar: on an iPhone the system makes room for the status bar
 * and the tab bar, on Android the tab bar already does, so only the top is padded here.
 */
export function Screen({ children, padTop = true, tab = false }: { children: ReactNode; padTop?: boolean; tab?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const ios = Platform.OS === 'ios';
  // In a browser the tabs float over the top of the page instead.
  const top = tab ? (ios ? 8 : Platform.OS === 'web' ? 76 : insets.top + 8) : padTop ? insets.top + 12 : 12;
  const bottom = tab ? 32 : insets.bottom + 40;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: top, paddingBottom: bottom, gap: space.gap }}
      contentInsetAdjustmentBehavior={tab && ios ? 'automatic' : 'never'}
    >
      {children}
    </ScrollView>
  );
}

/** A tab's big title, with room for one button on the right. */
export function Title({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View style={styles.title}>
      <T kind="title" style={{ flex: 1 }} lines={1}>
        {title}
      </T>
      {children}
    </View>
  );
}

/** A small round-ended button that stands out: dark on light, light on dark. */
export function Pill({ title, onPress, label }: { title: string; onPress: () => void; label?: string }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.pill, { backgroundColor: c.accent, opacity: pressed ? 0.7 : 1 }]}
    >
      <Text style={[type.small, { color: c.onAccent, fontWeight: '600' }]}>{title}</Text>
    </Pressable>
  );
}

/** A small heading over a group of things, like "TRIPS". */
export function Label({ children }: { children: string }) {
  return (
    <T kind="tiny" soft style={{ letterSpacing: 0.6, fontWeight: '600' }}>
      {children.toUpperCase()}
    </T>
  );
}

export function Card({ children, style, tint }: { children: ReactNode; style?: StyleProp<ViewStyle>; tint?: 'note' }) {
  const c = useColors();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: tint === 'note' ? c.note : c.card, borderColor: c.line },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'plain' | 'quiet';
  disabled?: boolean;
}) {
  const c = useColors();
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === 'quiet'
          ? { paddingHorizontal: 0, paddingVertical: 6, alignSelf: 'flex-start', borderWidth: 0 }
          : { backgroundColor: primary ? c.accent : c.card, borderColor: primary ? c.accent : c.line },
        { opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <Text
        style={[
          type.subheading,
          { color: primary ? c.onAccent : c.ink, textAlign: 'center' },
          kind === 'quiet' && { textDecorationLine: 'underline', fontWeight: '500' },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/** A line that opens another screen. */
export function Row({ title, detail, onPress, last }: { title: string; detail?: string; onPress: () => void; last?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: c.line, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <T kind="subheading">{title}</T>
        {detail ? <T kind="small" soft>{detail}</T> : null}
      </View>
      <T soft style={{ fontSize: 22 }}>›</T>
    </Pressable>
  );
}

export function Chip({ title, on, onPress }: { title: string; on?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      hitSlop={4}
      style={[styles.chip, { backgroundColor: on ? c.accent : c.field }]}
    >
      <Text style={[type.small, { color: on ? c.onAccent : c.ink }]}>{title}</Text>
    </Pressable>
  );
}

/** A photo from the library, or a quiet tile for a made-up one. */
export function Thumb({
  id,
  size,
  place,
  sample,
  onPress,
}: {
  id: string;
  size: number;
  place?: string | null;
  sample?: boolean;
  onPress?: () => void;
}) {
  const shade = sample ? ((id.length * 7 + Number(id.replace(/\D/g, '') || 0)) % 5) / 20 - 0.1 : 0;
  const body = sample ? (
    <View style={{ width: size, height: size, borderRadius: 8, backgroundColor: placeColor(place, shade) }} />
  ) : (
    <Image
      source={{ uri: photoUri(id) }}
      style={{ width: size, height: size, borderRadius: 8 }}
      contentFit="cover"
      recyclingKey={id}
      transition={120}
    />
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel="Open photo" onPress={onPress}>
      {body}
    </Pressable>
  );
}

export function Gap({ size = 8 }: { size?: number }) {
  return <View style={{ height: size }} />;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: space.radius, padding: 18, gap: 10 },
  button: { borderWidth: 1, borderRadius: 999, paddingVertical: 14, paddingHorizontal: 22 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  chip: { borderRadius: 999, paddingVertical: 9, paddingHorizontal: 14, minHeight: 38, justifyContent: 'center' },
  title: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  pill: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
});
