// A life, month by month: the photos on the phone, everything the downloads say, and the notes someone writes.
// The same rules as the page toolkit/lifekeeper/lifekeeper.py makes (render): your own notes first, then trips, work,
// where you were, who you talked to, what you listened to, watched and read, and what you wrote.

import { count, joined, MONTH_NAMES, thousands } from './dates.ts';
import { fixed1, homes, isTown, trips, type DaysByPlace, type ToldHome, type Towns, type Trip } from './places.ts';
import { FileLife, type Counter } from './readers.ts';

/** A photo as the phone's library gives it: when it was taken and, if the phone knew, where. */
export type PhotoRecord = {
  id: string;
  day: string;
  lat?: number | null;
  lon?: number | null;
  /** The place's name, worked out once when the photo is read (towns.placeName). */
  place?: string | null;
};

/** A line of one's own, like a row of my_events.csv. date: "2021", "2021-03" or "2021-03-14".
 * fromFile: it came from a my_events.csv in a download, so it's changed there, not in the app. */
export type Note = { id: string; date: string; title: string; note: string; fromFile?: boolean };
export type Home = ToldHome & { id: string };

type Dated2 = [string, string];
type Dated3 = [string, string, string];

export type MonthView = {
  month: string;
  photos: number;
  photoIds: string[];
  /** place → photos taken there, most first */
  places: [string, number][];
  notes: Note[];
  /** trips that start this month */
  trips: Trip[];
  work: Dated2[];
  /** places from the location history, most visits first */
  visited: [string, number][];
  /** person → messages both ways, most first */
  talk: [string, number][];
  /** artist → minutes, most first */
  music: [string, number][];
  watched: [string, number][];
  books: Dated3[];
  hours: [string, number][];
  moods: Dated2[];
  periods: string[];
  diary: Dated2[];
  calendar: Dated2[];
  kept: Dated2[];
  stories: Dated2[];
  comments: Dated3[];
  searches: [string, number][];
  asked: Dated2[];
  posts: Dated3[];
};

export type YearView = {
  year: string;
  photos: number;
  places: [string, number][];
  /** "Mostly in Berlin and Lisbon. Talked most with Leo, Anna and Grandpa. Listened most to …" */
  line: string;
  /** notes known only by the year: shown first */
  yearNotes: Note[];
  months: MonthView[];
  trips: number;
  notes: number;
  messages: number;
  posts: number;
  home: string | null;
};

export type Person = { name: string; first: string; last: string; messages: number; mine: number; busiest: string; group: boolean };

export type Life = {
  years: YearView[];
  months: Map<string, MonthView>;
  trips: Trip[];
  /** month → home town */
  homes: Map<string, string>;
  people: Person[];
  photos: number;
  notes: number;
  messages: number;
  posts: number;
  /** "2019–2025 · 242 photos · 4,215 messages with 7 people · 5 trips · 8 notes of my own" */
  summary: string;
  /** towns in the photos and the location history, most days first: what someone can pick as a home */
  towns: string[];
  /** photo IDs by day, for "On this day" */
  photosByDay: Map<string, string[]>;
  /** the country of a town, for trips and the countries you've been to */
  countryOf: (place: string) => string;
  /** what was read from the downloads, and what wasn't */
  read: Counter;
  skipped: Counter;
};

function bump(counter: Counter, key: string, by = 1): void {
  counter.set(key, (counter.get(key) ?? 0) + by);
}

/** Most first; a tie keeps the order they first appeared in (Python's Counter.most_common). */
export function mostCommon(counter: Counter | undefined, limit = Infinity): [string, number][] {
  if (!counter) return [];
  return [...counter.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
}

function compareTuples(a: readonly string[], b: readonly string[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  return a.length - b.length;
}
function sorted<T extends readonly string[]>(items: T[] | undefined): T[] {
  return [...(items ?? [])].sort(compareTuples);
}

/** The place a photo is in: worked out when it was read, or now. */
export function placeOf(photo: PhotoRecord, towns: Towns): string | null {
  return photo.place !== undefined ? photo.place : towns.placeName(photo.lat, photo.lon);
}

export function buildLife(photos: PhotoRecord[], myNotes: Note[], myHomes: Home[], towns: Towns, files = new FileLife()): Life {
  // Days in each town: the location history first, then the photos (lifekeeper.py reads them in that order). A snapshot
  // from a computer counts photos too; in months this phone has photos for, the phone's photos count and the snapshot's don't.
  const phoneMonths = new Set(photos.map((photo) => photo.day.slice(0, 7)));
  const located: DaysByPlace = new Map(
    [...files.located].map(([town, days]) => [town, new Map([...days].map(([day, n]) => [day, phoneMonths.has(day.slice(0, 7)) ? 0 : n]))]),
  );
  const photoMonths = new Map<string, { photos: number; ids: string[]; places: Counter }>();
  const photosByDay = new Map<string, string[]>();
  for (const photo of photos) {
    const month = photo.day.slice(0, 7);
    let entry = photoMonths.get(month);
    if (!entry) photoMonths.set(month, (entry = { photos: 0, ids: [], places: new Map() }));
    entry.photos += 1;
    entry.ids.push(photo.id);
    const ids = photosByDay.get(photo.day);
    if (ids) ids.push(photo.id);
    else photosByDay.set(photo.day, [photo.id]);
    const place = placeOf(photo, towns);
    if (!place) continue;
    bump(entry.places, place);
    if (isTown(place)) {
      let days = located.get(place);
      if (!days) located.set(place, (days = new Map()));
      bump(days, photo.day);
    }
  }
  for (const [month, counted] of files.photoMonths) {
    if (!photoMonths.has(month)) photoMonths.set(month, { photos: counted.photos, ids: [], places: new Map(counted.places) });
  }
  const photoTotal = [...photoMonths.values()].reduce((sum, entry) => sum + entry.photos, 0);
  /** The country of a town: from the town list, or from a snapshot for towns the list doesn't know. */
  const countryOf = (place: string) => towns.countryOf(place) || files.countries.get(place) || '';

  const fileNotes: Note[] = [];
  for (const [, items] of files.notes) {
    for (const [date, title, note] of items) fileNotes.push({ id: `file:${fileNotes.length}`, date, title, note, fromFile: true });
  }
  const notes = [...myNotes, ...fileNotes];
  const noteDays = notes.map((n) => [n.date, n.title] as [string, string]).sort(compareTuples);
  const told: ToldHome[] = [
    ...files.toldHomes.map(([place, from, until]) => ({ place, from, until })),
    ...myHomes.map(({ place, from, until }) => ({ place, from, until })),
  ];
  const journeys = located.size ? trips(located, { countryOf, where: (place) => towns.where(place) }, told, noteDays, files.toldTrips) : [];
  const homeByMonth = homes(located, told);

  const monthNotes = new Map<string, Note[]>();
  const yearNotes = new Map<string, Note[]>();
  for (const note of [...notes].sort((a, b) => compareTuples([a.date, a.title, a.note], [b.date, b.title, b.note]))) {
    const byMonth = note.date.length >= 7;
    const into = byMonth ? monthNotes : yearNotes;
    const key = note.date.slice(0, byMonth ? 7 : 4);
    const list = into.get(key);
    if (list) list.push(note);
    else into.set(key, [note]);
  }

  const keys = new Set<string>([...photoMonths.keys(), ...monthNotes.keys()]);
  for (const map of [files.visits, files.sent, files.talk, files.posts, files.work, files.music, files.watched, files.books,
    files.calendar, files.kept, files.searches, files.asked, files.hours, files.moods, files.stories, files.comments, files.periods]) {
    for (const key of (map as Map<string, unknown>).keys()) keys.add(key);
  }
  const monthKeys = [...keys].filter((m) => /^\d{4}-\d{2}$/.test(m)).sort();

  const months = new Map<string, MonthView>();
  for (const month of monthKeys) {
    const entry = photoMonths.get(month);
    months.set(month, {
      month,
      photos: entry?.photos ?? 0,
      photoIds: entry?.ids ?? [],
      places: mostCommon(entry?.places),
      notes: monthNotes.get(month) ?? [],
      trips: journeys.filter((trip) => trip.start.slice(0, 7) === month),
      work: sorted(files.work.get(month)),
      visited: mostCommon(files.visits.get(month)),
      talk: mostCommon(files.talk.get(month)),
      music: mostCommon(files.music.get(month)),
      watched: mostCommon(files.watched.get(month)),
      books: sorted(files.books.get(month)),
      hours: mostCommon(files.hours.get(month)),
      moods: sorted(files.moods.get(month)),
      periods: [...(files.periods.get(month) ?? [])].sort(),
      diary: sorted(files.diary.get(month)),
      calendar: sorted(files.calendar.get(month)),
      kept: sorted(files.kept.get(month)),
      stories: sorted(files.stories.get(month)),
      comments: sorted(files.comments.get(month)),
      searches: mostCommon(files.searches.get(month)),
      asked: sorted(files.asked.get(month)),
      posts: sorted(files.posts.get(month)),
    });
  }

  const yearKeys = [...new Set([...monthKeys.map((m) => m.slice(0, 4)), ...yearNotes.keys()])].sort();
  const years: YearView[] = yearKeys.map((year) => {
    const inYear = monthKeys.filter((m) => m.startsWith(year)).map((m) => months.get(m) as MonthView);
    const places = new Map<string, number>();
    const talk = new Map<string, number>();
    const music = new Map<string, number>();
    const homeCount = new Map<string, number>();
    for (const month of inYear) {
      // photos first; the location history fills in
      const where = photoMonths.get(month.month)?.places.size ? photoMonths.get(month.month)?.places : files.visits.get(month.month);
      for (const [place, n] of where ?? []) bump(places, place, n);
      for (const [person, n] of files.talk.get(month.month) ?? []) bump(talk, person, n);
      for (const [artist, n] of files.music.get(month.month) ?? []) bump(music, artist, n);
      const home = homeByMonth.get(month.month);
      if (home) bump(homeCount, home);
    }
    const line: string[] = [];
    if (places.size) line.push(`Mostly in ${joined(mostCommon(places, 3).map(([name]) => name))}.`);
    if (talk.size) line.push(`Talked most with ${joined(mostCommon(talk, 3).map(([name]) => name))}.`);
    if (music.size) line.push(`Listened most to ${joined(mostCommon(music, 3).map(([name]) => name))}.`);
    const posts = inYear.reduce((sum, m) => sum + m.posts.length, 0);
    if (posts) line.push(`${count(posts, 'post')}.`);
    const missing = MONTH_NAMES.filter((_, i) => !inYear.some((m) => m.month === `${year}-${String(i + 1).padStart(2, '0')}`));
    if (missing.length > 0 && missing.length <= 3 && year !== yearKeys[0] && year !== yearKeys[yearKeys.length - 1]) {
      line.push(`Nothing from ${joined(missing)}.`);
    }
    return {
      year,
      photos: inYear.reduce((sum, m) => sum + m.photos, 0),
      places: mostCommon(places),
      line: line.join(' '),
      yearNotes: yearNotes.get(year) ?? [],
      months: inYear,
      trips: inYear.reduce((sum, m) => sum + m.trips.length, 0),
      notes: (yearNotes.get(year)?.length ?? 0) + inYear.reduce((sum, m) => sum + m.notes.length, 0),
      messages: [...talk.values()].reduce((a, b) => a + b, 0),
      posts,
      home: homeCount.size ? mostCommon(homeCount, 1)[0][0] : null,
    };
  });

  const people: Person[] = [...files.people.entries()]
    .sort((a, b) => b[1].messages - a[1].messages)
    .map(([name, card]) => {
      const byYear = new Map<string, number>();
      for (const [month, counts] of files.talk) if (counts.get(name)) bump(byYear, month.slice(0, 4), counts.get(name) as number);
      return { name, ...card, busiest: mostCommon(byYear, 1)[0]?.[0] ?? '', group: name.endsWith(' (group)') };
    });
  const messages = people.reduce((sum, p) => sum + p.messages, 0);
  const postsTotal = [...files.posts.values()].reduce((sum, items) => sum + items.length, 0);

  const summary: string[] = [];
  if (yearKeys.length) summary.push(yearKeys.length > 1 ? `${yearKeys[0]}–${yearKeys[yearKeys.length - 1]}` : yearKeys[0]);
  if (photoTotal) summary.push(count(photoTotal, 'photo'));
  if (messages) {
    const groups = people.filter((p) => p.group).length;
    const persons = people.length - groups;
    const withWhom = [persons ? `with ${count(persons, 'person', 'people')}` : '', groups ? `in ${count(groups, 'group chat')}` : '']
      .filter(Boolean)
      .join(' and ');
    summary.push(`${thousands(messages)} ${messages === 1 ? 'message' : 'messages'} ${withWhom}`.trim());
  }
  if (journeys.length) summary.push(count(journeys.length, 'trip'));
  if (postsTotal) summary.push(count(postsTotal, 'post'));
  if (notes.length) summary.push(`${thousands(notes.length)} ${notes.length === 1 ? 'note' : 'notes'} of my own`);

  const townDays = new Map<string, number>();
  for (const [town, days] of located) townDays.set(town, days.size);

  return {
    years,
    months,
    trips: journeys,
    homes: homeByMonth,
    people,
    photos: photoTotal,
    countryOf,
    notes: notes.length,
    messages,
    posts: postsTotal,
    summary: summary.join(' · '),
    towns: mostCommon(townDays).map(([name]) => name),
    photosByDay,
    read: files.read,
    skipped: files.skipped,
  };
}

/** Where home was, as runs of months: [{ place: "Berlin", from: "2019-01", until: "2025-08" }]. */
export function homeRuns(byMonth: Map<string, string>): { place: string; from: string; until: string }[] {
  const runs: { place: string; from: string; until: string }[] = [];
  for (const month of [...byMonth.keys()].sort()) {
    const place = byMonth.get(month) as string;
    const last = runs[runs.length - 1];
    if (last && last.place === place) last.until = month;
    else runs.push({ place, from: month, until: month });
  }
  return runs;
}

/** "Lisbon, Sintra and more" for a trip's places. */
export function tripPlaces(trip: Trip): string {
  return trip.places.slice(0, 5).join(', ') + (trip.places.length > 5 ? ' and more' : '');
}

const ORDER = ['snapshots from a computer', 'photos', 'Telegram chats', 'WhatsApp chats', 'Messenger chats', 'Instagram chats', 'text messages', 'emails I sent',
  'location history files', 'Facebook posts', 'Instagram posts', 'X posts', 'retweets left out', 'Instagram stories', 'comments I wrote',
  'calendar events', 'songs played (Spotify)', 'YouTube videos watched', 'Netflix titles watched', 'books read', 'Keep notes',
  'searches', 'AI chats', 'time tracker entries', 'mood diary days', 'periods (Flo)', 'LinkedIn positions', 'notes of my own'];

/** ["252 photos", "1 WhatsApp chat"]: what was read, in a fixed order, singular when there's one. */
export function countList(counter: Counter): string[] {
  const items = [...counter.entries()]
    .filter(([, n]) => n)
    .sort((a, b) => (ORDER.includes(a[0]) ? ORDER.indexOf(a[0]) : ORDER.length) - (ORDER.includes(b[0]) ? ORDER.indexOf(b[0]) : ORDER.length));
  return items.map(([what, n]) => `${thousands(n)} ${n === 1 ? what.replace(/\b(\w+?)s\b/, '$1') : what}`);
}

/** "252 photos, 1 WhatsApp chat": the same as one line (lifekeeper.py: counted). */
export function counted(counter: Counter): string {
  return countList(counter).join(', ');
}

/** "3.8 on average (23 days)" for moods kept as numbers, "mostly good (23 days)" for moods kept as words. */
export function moodLine(days: Dated2[]): string {
  const values = days.map(([, mood]) => mood);
  const n = count(values.length, 'day');
  // float(value.replace(",", ".")) in Python: a plain number, or the mood is a word
  const numbers = values.map((v) => {
    const t = v.replace(',', '.').trim();
    return /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(t) ? Number(t) : null;
  });
  if (numbers.every((x) => x !== null)) {
    return `${fixed1((numbers as number[]).reduce((a, b) => a + b, 0) / numbers.length)} on average (${n})`;
  }
  const times = new Map<string, number>();
  for (const v of values) bump(times, v);
  return `mostly ${mostCommon(times, 1)[0][0]} (${n})`;
}
