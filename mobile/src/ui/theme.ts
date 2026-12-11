// The same calm look as the computer app and the page: few colors, plain type, light and dark.

import { useSyncExternalStore } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

const light = {
  bg: '#f6f5f2',
  card: '#ffffff',
  ink: '#1d1d1f',
  soft: '#6e6e73',
  faint: '#a1a1a6',
  line: '#e4e2dd',
  field: '#efeee9',
  accent: '#1d1d1f',
  onAccent: '#ffffff',
  bad: '#b3261e',
  note: '#fbf6e9',
};

const dark: typeof light = {
  bg: '#141416',
  card: '#1d1d20',
  ink: '#f2f2ef',
  soft: '#a1a1a6',
  faint: '#6e6e73',
  line: '#2e2e33',
  field: '#26262a',
  accent: '#f2f2ef',
  onAccent: '#141416',
  bad: '#ff8a80',
  note: '#2a261d',
};

export type Colors = typeof light;

/** Dark mode: like the phone, always on, or always off. */
export type Look = 'phone' | 'dark' | 'light';

let look: Look = 'phone';
const watchers = new Set<() => void>();
const watch = (watcher: () => void) => {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
};

export function setLook(next: Look) {
  look = next;
  // The tab bar, the alerts and the keyboard follow too (in a browser only the app's own colors change).
  if (Platform.OS !== 'web') Appearance.setColorScheme(next === 'phone' ? 'auto' : next);
  for (const watcher of watchers) watcher();
}

export function useColors(): Colors {
  const phone = useColorScheme();
  const chosen = useSyncExternalStore(watch, () => look, () => look);
  return (chosen === 'phone' ? phone : chosen) === 'dark' ? dark : light;
}

export const space = { gutter: 20, gap: 12, radius: 16 };

export const type = {
  title: { fontSize: 32, fontWeight: '700' as const, letterSpacing: -0.5 },
  heading: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.3 },
  subheading: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 17, lineHeight: 24 },
  small: { fontSize: 15, lineHeight: 21 },
  tiny: { fontSize: 13, lineHeight: 18 },
};

/** A quiet color for a place, so the made-up photos can be told apart. */
export function placeColor(place: string | null | undefined, shade = 0): string {
  const palette = ['#9fb7c9', '#c9b79f', '#a9c4a5', '#c7a6b4', '#b3abd0', '#d1c18e', '#9cc2bf', '#c4a99a'];
  let hash = 0;
  for (const ch of place ?? '') hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const base = palette[hash % palette.length];
  if (!shade) return base;
  const n = parseInt(base.slice(1), 16);
  const adjust = (c: number) => Math.max(0, Math.min(255, Math.round(c * (1 + shade))));
  const [r, g, b] = [adjust(n >> 16), adjust((n >> 8) & 255), adjust(n & 255)];
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
