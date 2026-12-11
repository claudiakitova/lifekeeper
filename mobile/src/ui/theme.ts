// The look: warm paper and ink, one terracotta accent for what you can do, and a few clear colors that tell kinds of
// things apart (places blue, people coral, music plum...). Titles in a serif, like a book; light and dark.

import { useSyncExternalStore } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

const light = {
  bg: '#F6F1E9',
  card: '#FFFDF9',
  ink: '#211C17',
  soft: '#6B6158',
  faint: '#A2988C',
  line: '#E6DED1',
  field: '#EFE8DC',
  accent: '#B84A32',
  accentSoft: '#F7E4DA',
  onAccent: '#FFFFFF',
  bad: '#B3261E',
  note: '#FBF0D9',
  /** a soft shadow under cards; none in the dark, where cards are lighter than the page instead */
  shadow: '0px 1px 2px rgba(33, 28, 23, 0.05), 0px 8px 24px rgba(33, 28, 23, 0.07)',
  border: 'transparent',
};

const dark: typeof light = {
  bg: '#14110E',
  card: '#1F1B17',
  ink: '#F3ECE2',
  soft: '#B0A597',
  faint: '#7A7064',
  line: '#2E2822',
  field: '#2A251F',
  accent: '#EE8A6C',
  accentSoft: '#3A2620',
  onAccent: '#1A120E',
  bad: '#FF8A80',
  note: '#2C2519',
  shadow: 'none',
  border: '#2E2822',
};

export type Colors = typeof light;

/** The colors that tell kinds of things apart, on icon tiles and dots. White icons sit on them in light and dark. */
export const hue = {
  place: '#3E7CB1',
  home: '#3E7CB1',
  people: '#D4664B',
  music: '#8E5BB5',
  book: '#4E9A6A',
  trip: '#E09A2B',
  note: '#C9A227',
  photo: '#2E9C95',
  time: '#5C6BC0',
  mood: '#D6578A',
  watch: '#C0453A',
  work: '#6D7B8A',
  post: '#3B8FD4',
  search: '#7A8B99',
  calendar: '#E0573F',
  plain: '#8A8076',
};
export type Hue = keyof typeof hue;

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

export const space = { gutter: 20, gap: 14, radius: 22 };

/** Apple's serif (New York) for titles and years, and its rounded face for big numbers. */
const serif = Platform.select({ ios: 'ui-serif', android: 'serif', default: 'ui-serif, "New York", Georgia, serif' });
const rounded = Platform.select({ ios: 'ui-rounded', android: undefined, default: 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif' });

export const type = {
  title: { fontFamily: serif, fontSize: 34, lineHeight: 40, fontWeight: '700' as const, letterSpacing: -0.4 },
  display: { fontFamily: serif, fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.3 },
  heading: { fontSize: 21, lineHeight: 27, fontWeight: '700' as const, letterSpacing: -0.3 },
  subheading: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 17, lineHeight: 24 },
  small: { fontSize: 15, lineHeight: 21 },
  tiny: { fontSize: 13, lineHeight: 18 },
  number: { fontFamily: rounded, fontSize: 24, lineHeight: 28, fontWeight: '700' as const },
};

/** Made-up photos are little postcards: a sky, a sun and two hills, in one palette per place. */
const POSTCARDS = [
  { sky: '#F7D9C4', sun: '#F4A261', back: '#E9B8A0', front: '#D98E73' }, // dawn
  { sky: '#BFE3E8', sun: '#FFF4D6', back: '#7FB8C4', front: '#4E8FA3' }, // sea
  { sky: '#DCEBD2', sun: '#FBE7A1', back: '#A9CF98', front: '#78A86B' }, // meadow
  { sky: '#CFC9EA', sun: '#F7C5A8', back: '#9C8FC9', front: '#6E62A6' }, // dusk
  { sky: '#F5E6C8', sun: '#F2C14E', back: '#E3C38E', front: '#C99A5B' }, // sand
  { sky: '#F6D5DC', sun: '#FFF8F0', back: '#E8A9B8', front: '#C97D93' }, // blossom
  { sky: '#2E3A59', sun: '#F5E6A8', back: '#3F4E73', front: '#25304A' }, // night
  { sky: '#D7E6E0', sun: '#F6E3B4', back: '#8DB3A2', front: '#4F7F6E' }, // forest
];

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function postcard(place: string | null | undefined) {
  return POSTCARDS[hash(place ?? '') % POSTCARDS.length];
}

/** Stirs a number so that ids one letter apart land far apart. */
function mix(n: number): number {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}

/** A number from 0 to 1 that stays the same for the same photo: where its sun and hills sit. */
export function jitter(id: string, salt: number): number {
  return (mix(hash(id) + Math.imul(salt, 0x9e3779b9)) % 1000) / 1000;
}

/** A person's color, the same every time, for the circle with their initials. */
export function personColor(name: string): string {
  const colors = [hue.people, hue.place, hue.music, hue.book, hue.trip, hue.photo, hue.time, hue.mood];
  return colors[hash(name) % colors.length];
}

/** The old flat color of a place, kept for anything that wants one color per place. */
export function placeColor(place: string | null | undefined): string {
  return postcard(place).back;
}
