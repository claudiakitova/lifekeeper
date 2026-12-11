// Looking back and around: what happened on this day in other years, your life so far in a few numbers, what has
// changed lately, and what's coming up (anniversaries of your own moments, and plans you've dated in the future).

import { addDays, count, dayNumber, monthTitle, thousands, when } from './dates.ts';
import { homeRuns, mostCommon, tripPlaces, type Life, type Note, type PhotoRecord } from './life.ts';
import type { Trip } from './places.ts';

export type Moment = { kind: string; text: string; photoIds?: string[] };
export type Day = { year: string; yearsAgo: number; day: string; moments: Moment[] };

/** Everything dated on this day of the year (MM-DD) in earlier years, the latest year first. */
export function onThisDay(life: Life, today: string): Day[] {
  const monthDay = today.slice(5, 10);
  const thisYear = Number(today.slice(0, 4));
  const out: Day[] = [];
  for (const year of [...life.years].reverse()) {
    const y = Number(year.year);
    if (y >= thisYear) continue;
    const day = `${year.year}-${monthDay}`;
    const month = life.months.get(day.slice(0, 7));
    const moments: Moment[] = [];
    for (const note of month?.notes ?? []) if (note.date === day) moments.push({ kind: 'note', text: note.note ? `${note.title}: ${note.note}` : note.title });
    for (const trip of life.trips) {
      if (trip.start <= day && day <= trip.end) moments.push({ kind: 'trip', text: `${trip.start === day ? 'Set off for' : 'In'} ${tripPlaces(trip)}` });
    }
    const ids = life.photosByDay.get(day);
    if (ids?.length) moments.push({ kind: 'photos', text: count(ids.length, 'photo'), photoIds: ids });
    for (const person of life.people) if (person.first === day && !person.group) moments.push({ kind: 'first', text: `First message with ${person.name}` });
    for (const [d, where, text] of month?.posts ?? []) if (d === day) moments.push({ kind: 'post', text: `${where}: ${text}` });
    for (const [d, text] of month?.diary ?? []) if (d === day) moments.push({ kind: 'diary', text });
    for (const [d, text] of month?.calendar ?? []) if (d === day) moments.push({ kind: 'calendar', text });
    for (const [d, text] of month?.kept ?? []) if (d === day) moments.push({ kind: 'kept', text });
    for (const [d, title, author] of month?.books ?? []) if (d === day) moments.push({ kind: 'book', text: `Finished ${title}${author ? ` by ${author}` : ''}` });
    if (moments.length) out.push({ year: year.year, yearsAgo: thisYear - y, day, moments });
  }
  return out;
}

export type SoFar = {
  span: string;
  facts: string[];
  firstPhoto: { day: string; place: string | null } | null;
  longestTrip: Trip | null;
  closest: { name: string; messages: number; since: string } | null;
  favouriteArtist: { name: string; hours: number } | null;
  countries: string[];
  homes: string[];
};

/** Your life so far, in a few numbers and firsts. */
export function lifeSoFar(life: Life, photos: Map<string, PhotoRecord>): SoFar | null {
  if (!life.years.length) return null;
  const first = life.years[0].year;
  const homes = [...new Set(homeRuns(life.homes).map((run) => run.place))];
  const countries = [
    ...new Set([...homes.map((home) => life.countryOf(home)), ...life.trips.flatMap((trip) => trip.countries)].filter(Boolean)),
  ];
  const music = new Map<string, number>();
  for (const month of life.months.values()) for (const [artist, minutes] of month.music) music.set(artist, (music.get(artist) ?? 0) + minutes);
  const firstMonth = [...life.months.values()].find((m) => m.photoIds.length);
  const onPhone = firstMonth ? photos.get(firstMonth.photoIds[0]) : undefined;
  // photos counted on a computer (in a snapshot) have a month and a place, but no picture on the phone
  const counted = [...life.months.values()].find((m) => m.photos > 0);
  const firstPhoto =
    counted && (!onPhone || counted.month < onPhone.day.slice(0, 7))
      ? { day: counted.month, place: counted.places[0]?.[0] ?? null }
      : onPhone
        ? { day: onPhone.day, place: onPhone.place ?? null }
        : null;
  const person = life.people.find((p) => !p.group);
  const longest = [...life.trips].sort((a, b) => b.days - a.days)[0] ?? null;
  const facts = [
    life.photos ? count(life.photos, 'photo') : '',
    life.people.length ? count(life.people.filter((p) => !p.group).length, 'person', 'people') + ' you wrote to' : '',
    life.messages ? count(life.messages, 'message') : '',
    life.trips.length ? count(life.trips.length, 'trip') : '',
    countries.length ? count(countries.length, 'country', 'countries') : '',
    homes.length ? count(homes.length, 'home') : '',
    life.posts ? count(life.posts, 'post') : '',
    life.notes ? `${thousands(life.notes)} ${life.notes === 1 ? 'note' : 'notes'} of your own` : '',
  ].filter(Boolean);
  const top = mostCommon(music, 1)[0];
  return {
    // "Since 2019", never "2019–2025": a span with an end year reads like the dates on a gravestone
    span: `Since ${first}`,
    facts,
    firstPhoto,
    longestTrip: longest,
    closest: person ? { name: person.name, messages: person.messages, since: person.first } : null,
    favouriteArtist: top ? { name: top[0], hours: top[1] / 60 } : null,
    countries,
    homes,
  };
}

export type Lately = {
  /** the three months looked at, and the same three a year before */
  since: string;
  until: string;
  people: [string, number][];
  /** people you wrote to often a year before, and much less now */
  drifted: { name: string; then: number; now: number }[];
  /** people you hardly wrote to a year before */
  newer: string[];
  music: string[];
  places: string[];
};

function monthsBack(month: string, n: number): string {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 - n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** The last three months that have messages, photos or music, against the same three months a year before. */
export function lately(life: Life, today: string): Lately | null {
  const now = today.slice(0, 7);
  const active = [...life.months.values()].filter((m) => m.month <= now && (m.talk.length || m.photos || m.music.length));
  if (!active.length) return null;
  const until = active[active.length - 1].month;
  const window = [0, 1, 2].map((n) => monthsBack(until, n));
  const before = window.map((m) => monthsBack(m, 12));
  const sum = (keys: string[], pick: (m: NonNullable<ReturnType<typeof life.months.get>>) => [string, number][]) => {
    const total = new Map<string, number>();
    for (const key of keys) {
      const m = life.months.get(key);
      if (m) for (const [name, n] of pick(m)) total.set(name, (total.get(name) ?? 0) + n);
    }
    return total;
  };
  const talkNow = sum(window, (m) => m.talk);
  const talkThen = sum(before, (m) => m.talk);
  const drifted = mostCommon(talkThen)
    .filter(([name, then]) => then >= 20 && (talkNow.get(name) ?? 0) <= then / 4 && !name.endsWith(' (group)'))
    .slice(0, 3)
    .map(([name, then]) => ({ name, then, now: talkNow.get(name) ?? 0 }));
  const newer = mostCommon(talkNow)
    .filter(([name, n]) => n >= 20 && (talkThen.get(name) ?? 0) <= n / 4 && !name.endsWith(' (group)'))
    .slice(0, 3)
    .map(([name]) => name);
  return {
    since: window[2],
    until,
    people: mostCommon(talkNow, 3),
    drifted,
    newer,
    music: mostCommon(sum(window, (m) => m.music), 3).map(([name]) => name),
    places: mostCommon(sum(window, (m) => m.places), 3).map(([name]) => name),
  };
}

export type ComingUp = { day: string; text: string; kind: 'anniversary' | 'plan' };

/** The next few weeks: anniversaries of your own dated notes and of trips, and notes you've dated in the future. */
export function comingUp(life: Life, today: string, days = 31): ComingUp[] {
  const end = addDays(today, days);
  const out: ComingUp[] = [];
  const thisYear = Number(today.slice(0, 4));
  const next = (date: string): string | null => {
    for (const year of [thisYear, thisYear + 1]) {
      const day = `${year}${date.slice(4, 10)}`;
      if (day.slice(5) === '02-29' && !(year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0))) continue;
      if (day >= today && day <= end) return day;
    }
    return null;
  };
  for (const month of life.months.values()) {
    for (const note of month.notes) {
      if (note.date.length !== 10) continue;
      if (note.date > today) {
        if (note.date <= end) out.push({ day: note.date, text: note.title, kind: 'plan' });
        continue;
      }
      const day = next(note.date);
      const years = day ? Number(day.slice(0, 4)) - Number(note.date.slice(0, 4)) : 0;
      if (day && years > 0) out.push({ day, text: `${count(years, 'year')} since: ${note.title}`, kind: 'anniversary' });
    }
  }
  for (const trip of life.trips) {
    if (trip.note) continue; // the note about the trip has its own anniversary, in your words
    const day = next(trip.start);
    const years = day ? Number(day.slice(0, 4)) - Number(trip.start.slice(0, 4)) : 0;
    if (day && years > 0) out.push({ day, text: `${count(years, 'year')} since you set off for ${tripPlaces(trip)}`, kind: 'anniversary' });
  }
  // plans known only by their month: shown when that month comes
  for (const month of life.months.values()) {
    if (month.month > today.slice(0, 7) && month.month <= end.slice(0, 7)) {
      for (const note of month.notes) if (note.date.length === 7) out.push({ day: `${note.date}-01`, text: `${note.title} (${monthTitle(note.date)})`, kind: 'plan' });
    }
  }
  return out.sort((a, b) => dayNumber(a.day) - dayNumber(b.day) || a.text.localeCompare(b.text));
}

/** Notes dated after today: plans, in the order they come. A plan for "2027" counts; one for this year doesn't. */
export function plans(life: Life, today: string): Note[] {
  const all = [...life.months.values()].flatMap((m) => m.notes).concat(life.years.flatMap((y) => y.yearNotes));
  return all.filter((note) => note.date > today).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function inWords(day: string, today: string): string {
  const n = dayNumber(day) - dayNumber(today);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  return when(day);
}
