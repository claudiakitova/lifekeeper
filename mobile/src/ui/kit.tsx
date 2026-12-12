// The few building blocks every screen uses: text, cards, buttons, rows, icons, chips and photo thumbnails.

import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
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
import { hue as hues, jitter, personColor, postcard, space, type, useColors, type Hue } from './theme';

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
  const bottom = tab ? 36 : insets.bottom + 40;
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

/** A tab's big title in the serif, a line under it, and room for one button on the right. */
export function Title({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <View style={{ gap: 2, marginBottom: 2 }}>
      <View style={styles.title}>
        <T kind="title" style={{ flex: 1 }} lines={1}>
          {title}
        </T>
        {children}
      </View>
      {sub ? (
        <T kind="small" soft>
          {sub}
        </T>
      ) : null}
    </View>
  );
}

/** A heading over a part of a screen, with a short word on the right if there's more to say. */
export function Heading({ title, detail, children }: { title: string; detail?: string; children?: ReactNode }) {
  return (
    <View style={styles.heading}>
      <T kind="heading" style={{ flex: 1 }}>
        {title}
      </T>
      {detail ? (
        <T kind="small" soft>
          {detail}
        </T>
      ) : null}
      {children}
    </View>
  );
}

/** A small heading over a group of things, like "TRIPS". */
export function Label({ children, color }: { children: string; color?: string }) {
  return (
    <T kind="tiny" soft style={[{ letterSpacing: 0.7, fontWeight: '700' }, color ? { color } : null]}>
      {children.toUpperCase()}
    </T>
  );
}

/** The terracotta button with rounded ends, for the one thing a screen asks you to do. */
export function Pill({ title, onPress, label, icon }: { title: string; onPress: () => void; label?: string; icon?: IconName }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.pill, { backgroundColor: c.accent, opacity: pressed ? 0.75 : 1 }]}
    >
      {icon ? <Icon name={icon} size={15} color={c.onAccent} /> : null}
      <Text style={[type.small, { color: c.onAccent, fontWeight: '700' }]}>{title}</Text>
    </Pressable>
  );
}

export function Card({
  children,
  style,
  tint,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tint?: 'note' | 'accent';
}) {
  const c = useColors();
  const background = tint === 'note' ? c.note : tint === 'accent' ? c.accentSoft : c.card;
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: background, borderColor: tint ? 'transparent' : c.border, boxShadow: tint ? 'none' : c.shadow },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A card you can tap: the whole of it opens something. */
export function TapCard({
  children,
  onPress,
  label,
  hint,
  style,
}: {
  children: ReactNode;
  onPress: () => void;
  label?: string;
  hint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: c.card, borderColor: c.border, boxShadow: c.shadow, transform: [{ scale: pressed ? 0.985 : 1 }] },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  icon,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'plain' | 'quiet';
  disabled?: boolean;
  icon?: IconName;
}) {
  const c = useColors();
  const primary = kind === 'primary';
  const quiet = kind === 'quiet';
  // a button that can't be pressed is plain with gray words: still readable, never mistaken for the main one
  const color = disabled ? c.soft : primary ? c.onAccent : quiet ? c.accent : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        quiet
          ? { paddingHorizontal: 0, paddingVertical: 8, alignSelf: 'flex-start' }
          : { backgroundColor: primary && !disabled ? c.accent : c.field },
        { opacity: pressed ? 0.75 : 1 },
      ]}
    >
      {icon ? <Icon name={icon} size={17} color={color} /> : null}
      <Text style={[type.subheading, { color, textAlign: 'center' }]}>{title}</Text>
    </Pressable>
  );
}

/** Counts one to a line in two columns ("242 photos", "5 Telegram chats"): easier to take in than one long sentence. */
export function Counts({ items }: { items: string[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 }}>
      {items.map((item) => (
        <T key={item} kind="small" style={{ width: '50%', paddingRight: 8 }}>
          {item}
        </T>
      ))}
    </View>
  );
}

/** A group of rows on one card, like the iPhone's Settings. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Card style={[{ paddingVertical: 4, paddingHorizontal: 0, gap: 0 }, style]}>{children}</Card>;
}

/** One line in a group: a colored icon, words, and an arrow when it opens something. */
export function Row({
  title,
  detail,
  icon,
  tint,
  onPress,
  last,
  right,
  danger,
}: {
  title: string;
  detail?: string;
  icon?: IconName;
  tint?: Hue;
  onPress?: () => void;
  last?: boolean;
  right?: ReactNode;
  danger?: boolean;
}) {
  const c = useColors();
  const body = (
    <View style={styles.row}>
      {icon ? <IconTile name={icon} tint={tint ?? 'plain'} /> : null}
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 13,
          borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
          borderBottomColor: c.line,
        }}
      >
        <View style={{ flex: 1, gap: 1 }}>
          <T kind="body" style={danger ? { color: c.bad } : null}>
            {title}
          </T>
          {detail ? (
            <T kind="tiny" soft>
              {detail}
            </T>
          ) : null}
        </View>
        {right}
        {onPress ? <Icon name="chevron" size={14} color={c.faint} /> : null}
      </View>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ backgroundColor: pressed ? c.field : 'transparent' })}>
      {body}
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
      <Text style={[type.small, { color: on ? c.onAccent : c.ink, fontWeight: on ? '700' : '500' }]}>{title}</Text>
    </Pressable>
  );
}

/** Two or three choices side by side, one of them on, like the iPhone's segmented control. */
export function Segmented<V extends string | boolean>({
  options,
  value,
  onChange,
}: {
  options: { title: string; value: V }[];
  value: V;
  onChange: (value: V) => void;
}) {
  const c = useColors();
  return (
    <View style={[styles.segments, { backgroundColor: c.field }]}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, { flexGrow: 1 }, on && { backgroundColor: c.card, boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.12)' }]}
          >
            <Text style={[type.tiny, { color: c.ink, fontWeight: on ? '700' : '500' }]} numberOfLines={1}>
              {option.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const ICONS = {
  place: { ios: 'mappin.and.ellipse', android: 'location_on' },
  home: { ios: 'house.fill', android: 'home' },
  people: { ios: 'person.2.fill', android: 'group' },
  person: { ios: 'person.fill', android: 'person' },
  message: { ios: 'bubble.left.and.bubble.right.fill', android: 'forum' },
  music: { ios: 'music.note', android: 'music_note' },
  book: { ios: 'book.fill', android: 'menu_book' },
  trip: { ios: 'airplane', android: 'flight' },
  note: { ios: 'pencil', android: 'edit' },
  photo: { ios: 'photo.on.rectangle', android: 'photo_library' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  post: { ios: 'text.bubble.fill', android: 'chat' },
  watch: { ios: 'tv.fill', android: 'tv' },
  time: { ios: 'clock.fill', android: 'schedule' },
  mood: { ios: 'face.smiling', android: 'mood' },
  work: { ios: 'briefcase.fill', android: 'work' },
  search: { ios: 'magnifyingglass', android: 'search' },
  ai: { ios: 'sparkles', android: 'auto_awesome' },
  diary: { ios: 'book.closed.fill', android: 'book' },
  cycle: { ios: 'drop.fill', android: 'water_drop' },
  visited: { ios: 'figure.walk', android: 'directions_walk' },
  plus: { ios: 'plus', android: 'add' },
  chevron: { ios: 'chevron.right', android: 'chevron_right' },
  lock: { ios: 'lock.fill', android: 'lock' },
  map: { ios: 'map.fill', android: 'map' },
  restart: { ios: 'arrow.counterclockwise', android: 'restart_alt' },
  download: { ios: 'tray.and.arrow.down.fill', android: 'download' },
  code: { ios: 'chevron.left.forwardslash.chevron.right', android: 'code' },
  moon: { ios: 'moon.fill', android: 'dark_mode' },
  star: { ios: 'star.fill', android: 'star' },
  globe: { ios: 'globe.europe.africa.fill', android: 'public' },
  camera: { ios: 'camera.fill', android: 'photo_camera' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh' },
  heart: { ios: 'heart.fill', android: 'favorite' },
  past: { ios: 'clock.arrow.circlepath', android: 'history' },
} as const;
export type IconName = keyof typeof ICONS;

/** An icon from the phone's own set: SF Symbols on an iPhone, Material Symbols on Android and in a browser. */
export function Icon({ name, size = 17, color }: { name: IconName; size?: number; color?: string }) {
  const c = useColors();
  const icon = ICONS[name];
  return (
    <SymbolView
      name={{ ios: icon.ios, android: icon.android, web: icon.android }}
      size={size}
      tintColor={color ?? c.ink}
      weight="semibold"
      fallback={<View style={{ width: size, height: size }} />}
    />
  );
}

/** A rounded colored square with a white icon, the way Settings marks its rows. */
export function IconTile({ name, tint, size = 30 }: { name: IconName; tint: Hue; size?: number }) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.27, backgroundColor: hues[tint] }]}>
      <Icon name={name} size={size * 0.55} color="#FFFFFF" />
    </View>
  );
}

/** A circle with someone's initials, in their own color. */
export function Avatar({ name, size = 42 }: { name: string; size?: number }) {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  const initials = ((words[0]?.[0] ?? '?') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size / 2, backgroundColor: personColor(name) }]}>
      <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: size * 0.38 }}>{initials}</Text>
    </View>
  );
}

/** A day as a little calendar page: the month on top, the day under it. */
export function DateBadge({ month, day }: { month: string; day: string }) {
  const c = useColors();
  return (
    <View style={[styles.badge, { backgroundColor: c.card, borderColor: c.line }]}>
      <Text style={[type.tiny, { color: c.accent, fontWeight: '700', fontSize: 11, lineHeight: 13 }]}>{month.toUpperCase()}</Text>
      <Text style={[type.number, { color: c.ink, fontSize: 19, lineHeight: 22 }]}>{day}</Text>
    </View>
  );
}

/** A made-up photo as a postcard: a sky, a sun and two hills, in its place's colors. */
function Postcard({ id, place, width, height, radius }: { id: string; place?: string | null; width: number; height: number; radius: number }) {
  const p = postcard(place);
  const s = Math.max(width, height);
  const sun = s * (0.16 + 0.14 * jitter(id, 3));
  return (
    <View style={{ width, height, borderRadius: radius, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: p.sky }}>
      <View
        style={{
          position: 'absolute',
          width: sun,
          height: sun,
          borderRadius: sun,
          backgroundColor: p.sun,
          left: width * (0.12 + 0.6 * jitter(id, 7)),
          top: height * (0.1 + 0.22 * jitter(id, 11)),
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: s * 1.5,
          height: s,
          borderRadius: s,
          backgroundColor: p.back,
          left: -s * (0.2 + 0.5 * jitter(id, 13)),
          top: height * (0.5 + 0.12 * jitter(id, 17)),
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: s * 1.4,
          height: s,
          borderRadius: s,
          backgroundColor: p.front,
          left: s * (0.05 + 0.3 * jitter(id, 19)) - s * 0.2,
          top: height * (0.68 + 0.1 * jitter(id, 23)),
        }}
      />
    </View>
  );
}

/** A photo from the library, or a postcard for a made-up one. */
export function Thumb({
  id,
  size,
  height,
  place,
  sample,
  onPress,
  radius = 12,
}: {
  id: string;
  size: number;
  height?: number;
  place?: string | null;
  sample?: boolean;
  onPress?: () => void;
  radius?: number;
}) {
  const h = height ?? size;
  const body = sample ? (
    <Postcard id={id} place={place} width={size} height={h} radius={radius} />
  ) : (
    <Image
      source={{ uri: photoUri(id) }}
      style={{ width: size, height: h, borderRadius: radius, borderCurve: 'continuous' }}
      contentFit="cover"
      recyclingKey={id}
      transition={150}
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
  card: { borderWidth: 1, borderRadius: space.radius, borderCurve: 'continuous', padding: 18, gap: 10 },
  button: {
    borderRadius: 999,
    paddingVertical: 15,
    paddingHorizontal: 22,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16, paddingRight: 16 },
  chip: { borderRadius: 999, paddingVertical: 9, paddingHorizontal: 15, minHeight: 38, justifyContent: 'center' },
  title: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  heading: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 10 },
  segments: { flexDirection: 'row', borderRadius: 10, padding: 2, gap: 2 },
  segment: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  tile: { alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
  badge: {
    width: 48,
    height: 52,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
