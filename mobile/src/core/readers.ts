// Every export Lifekeeper reads, ported line by line from toolkit/lifekeeper/lifekeeper.py (the readers and read_all),
// so the phone reads a download exactly as the computer does. tests/readers.test.ts replays every case the toolkit's
// own tests check, and the demo person's exports, and compares the results with the Python code's.
//
// Photos inside downloads are left out here: the phone reads photos from its own library instead. Gmail's .mbox files
// are read on a computer for now.

import { dayFromNumber, pad, SHORT } from './dates.ts';
import type { Towns } from './places.ts';
import { casefold, csvRecords, decode, readable, splitLines, squash, unescapeHtml, xmlElements } from './text.ts';

export type Counter = Map<string, number>;
type Card = { first: string; last: string; messages: number; mine: number };

export const PHOTO_TYPES = new Set(['.jpg', '.jpeg', '.png', '.heic', '.webp']);
export const SAMPLE_MARKER = '.lifekeeper-sample';
export const SKIP_DIRS = new Set([
  'node_modules', '__pycache__', 'site-packages', 'venv', '$recycle.bin', 'system volume information', 'thumbs',
  'thumbnails', 'cache', 'assets',
]);

export function bump(counter: Counter, key: string, by = 1): void {
  counter.set(key, (counter.get(key) ?? 0) + by);
}

function within<T>(map: Map<string, T>, key: string, make: () => T): T {
  let value = map.get(key);
  if (value === undefined) map.set(key, (value = make()));
  return value;
}

function inner(map: Map<string, Counter>, key: string): Counter {
  return within(map, key, () => new Map());
}

function add<T>(map: Map<string, T[]>, key: string, item: T): void {
  within(map, key, () => [] as T[]).push(item);
}

/** What the files say: lifekeeper.py's Life, without the photos. */
export class FileLife {
  me = new Set<string>();
  visits = new Map<string, Counter>(); // month → place → visits in the location history
  sent: Counter = new Map(); // month → messages I wrote
  talk = new Map<string, Counter>(); // month → person → messages both ways
  people = new Map<string, Card>(); // person → first day, last day, messages, mine
  posts = new Map<string, [string, string, string][]>(); // month → (day, where, text)
  notes = new Map<string, [string, string, string][]>(); // month (or year) → (day, title, note)
  work = new Map<string, [string, string][]>(); // month → (month, text) from LinkedIn
  music = new Map<string, Counter>(); // month → artist → minutes
  watched = new Map<string, Counter>(); // month → show or channel → times
  books = new Map<string, [string, string, string][]>(); // month → (day, title, author)
  calendar = new Map<string, [string, string][]>(); // month → (day, event)
  kept = new Map<string, [string, string][]>(); // month → (day, note) from Google Keep
  searches = new Map<string, Counter>(); // month → what I searched for → times
  asked = new Map<string, [string, string][]>(); // month → (day, title) of a conversation with an AI
  hours = new Map<string, Counter>(); // month → activity → hours
  moods = new Map<string, [string, string][]>(); // month → (day, mood)
  diary = new Map<string, [string, string][]>(); // month → (day, text) from a mood diary
  stories = new Map<string, [string, string][]>(); // month → (day, caption)
  comments = new Map<string, [string, string, string][]>(); // month → (day, where, text)
  periods = new Map<string, string[]>(); // month → day a period started
  read: Counter = new Map(); // what was read
  skipped: Counter = new Map(); // why something wasn't
  located = new Map<string, Counter>(); // town → day → photos (0 for a day known from the location history)
  toldHomes: [string, string, string][] = []; // (town, from, until) from my_homes.csv
  toldTrips: [string, string, string][] = []; // (from, until, note) from my_trips.csv: days that were one trip
  photoMonths = new Map<string, { photos: number; places: Counter }>(); // month → photos counted on a computer (from a snapshot)
  countries = new Map<string, string>(); // town → country, for towns the town list doesn't know (from a snapshot)

  constructor(me: string[] = []) {
    for (const name of me) if (name.trim()) this.me.add(casefold(name));
  }

  message(day: string, person: string | null, mine: boolean): void {
    const month = day.slice(0, 7);
    if (mine) bump(this.sent, month);
    if (person) {
      bump(inner(this.talk, month), person);
      const card = within(this.people, person, () => ({ first: day, last: day, messages: 0, mine: 0 }));
      if (day < card.first) card.first = day;
      if (day > card.last) card.last = day;
      card.messages += 1;
      card.mine += mine ? 1 : 0;
    }
  }

  /** A day spent in a town: for visits and trips. Only real towns, not "near ..." or coordinates. */
  locate(day: string, place: string | null, photos = 0): void {
    if (place && day.length === 10 && !place.startsWith('near ') && !place.includes('°')) {
      bump(inner(this.located, place), day, photos);
    }
  }
}

// ---------- dates ----------

/** A date from a Unix timestamp (seconds or milliseconds) or an ISO string, as YYYY-MM-DD. */
export function dayOf(value: unknown): string | null {
  if (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))) {
    const number = Number(value);
    const ms = (number > 1e11 ? number / 1000 : number) * 1000;
    const t = new Date(ms);
    if (!Number.isFinite(ms) || Number.isNaN(t.getTime())) return null;
    const year = t.getUTCFullYear();
    if (year < 1 || year > 9999) return null;
    return `${String(year).padStart(4, '0')}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  return null;
}

/** A real calendar day, or null (datetime(year, month, day) in Python). */
function realDate(year: number, month: number, day: number): string | null {
  if (!(year >= 1 && year <= 9999 && month >= 1 && month <= 12 && day >= 1)) return null;
  const days = [31, (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day > days[month - 1]) return null;
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`;
}

/** The day in "2024-03-05 08:10", "2024.03.05", "Mar 5, 2024, 8:10 AM" or "05.03.2024 08:10". */
export function stampDay(value: string | undefined): string | null {
  const text = (value || '').trim();
  let found = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(text);
  if (found) return realDate(Number(found[1]), Number(found[2]), Number(found[3]));
  found = /^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})/.exec(text);
  const title = found ? found[1][0].toUpperCase() + found[1].slice(1).toLowerCase() : '';
  if (found && SHORT.includes(title)) return realDate(Number(found[3]), SHORT.indexOf(title) + 1, Number(found[2]));
  found = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(text);
  if (!found) return null;
  return realDate(Number(found[3]), Number(found[2]), Number(found[1]));
}

// ---------- the readers ----------

type Json = Record<string, unknown>;
const isDict = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));
const dict = (value: unknown): Json => (isDict(value) ? value : {});

/** Counter.most_common(1)[0][0], or undefined. A tie goes to the one seen first. */
function mostCommon(counter: Counter): string | undefined {
  let best: string | undefined;
  for (const [key, n] of counter) if (best === undefined || n > (counter.get(best) as number)) best = key;
  return best;
}

export function telegram(life: FileLife, data: Json): void {
  const info = dict(data.personal_information);
  let owner: string | null = info.user_id ? `user${text(info.user_id)}` : null;
  if (info.first_name) life.me.add(casefold(`${text(info.first_name)} ${text(info.last_name ?? '')}`.trim()));
  if (isDict(data.chats) && !Array.isArray(data.chats.list)) throw new Error('not a Telegram export'); // Python: KeyError
  const chats = isDict(data.chats) ? list(data.chats.list) : [data];
  if (!owner && !life.me.size) {
    // the one who writes in every chat is the owner
    const senders: Counter = new Map();
    for (const chat of chats) {
      const seen = new Set<string>();
      for (const message of list(dict(chat).messages)) {
        const from = dict(message).from_id;
        if (from && !seen.has(text(from))) seen.add(text(from));
      }
      for (const from of seen) bump(senders, from);
    }
    owner = senders.size && chats.length > 1 ? (mostCommon(senders) as string) : null;
  }
  for (const chat of chats.map(dict)) {
    const kind = chat.type;
    let person: string | null = text(chat.name) || 'deleted account';
    if (kind === 'private_group' || kind === 'private_supergroup') person += ' (group)';
    else if (kind !== 'personal_chat') person = null; // channels and public groups: only my own messages count
    for (const message of list(chat.messages).map(dict)) {
      const day = dayOf(message.date);
      if (message.type !== 'message' || !day) continue;
      const mine = (!!owner && text(message.from_id) === owner && message.from_id != null) || life.me.has(casefold(text(message.from)));
      life.message(day, person, mine);
    }
  }
  bump(life.read, 'Telegram chats', chats.length);
}

const WHATSAPP = new RegExp(
  '^\\u200e?\\[?(\\d{1,4})[./-](\\d{1,2})[./-](\\d{2,4}),?\\s+(\\d{1,2}):(\\d{2})(?::\\d{2})?\\s*([AaPp]\\.?\\s?[Mm]\\.?)?\\]?\\s*(?:[-\\u2013]\\s*)?' +
    '([^:]{1,60}?):\\s',
);

/** (day, sender) for every message line. The date order (day first or month first) is worked out from the file itself. */
export function whatsappLines(content: string): [string, string][] {
  const rows: string[][] = [];
  for (const line of splitLines(content)) {
    const match = WHATSAPP.exec(line);
    if (match) rows.push(match.slice(1));
  }
  if (!rows.length) return [];
  let monthFirst = rows.some((row) => row[5]) && !rows.some((row) => Number(row[0]) > 12);
  if (rows.some((row) => Number(row[1]) > 12)) monthFirst = true;
  if (rows.some((row) => Number(row[0]) > 12 && row[0].length <= 2)) monthFirst = false;
  const out: [string, string][] = [];
  for (const row of rows) {
    const [a, b] = row;
    let year = row[2];
    let month: string;
    let day: string;
    if (a.length === 4) [year, month, day] = [a, b, year];
    else {
      [month, day] = monthFirst ? [a, b] : [b, a];
      if (year.length === 2) year = `20${year}`;
    }
    const date = realDate(Number(year), Number(month), Number(day));
    if (date) out.push([date, row[6].trim()]);
  }
  return out;
}

const CHAT_NAME = [
  /^(?:whatsapp[ -]?chat|chat de whatsapp|conversa do whatsapp|discussion whatsapp|chat whatsapp|czat whatsapp|чат whatsapp)\s*(?:with|con|com|mit|avec|met|z|с|з|-)\s+(.+)$/i,
  /^whatsapp chat\s*-\s*(.+)$/i,
  /^(.+?)\s+ile whatsapp sohbeti$/i,
];

function baseName(name: string): string {
  return name.split('/').pop() ?? name;
}
function stemOf(name: string): string {
  const base = baseName(name);
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(0, dot) : base;
}
function parentName(name: string): string {
  const parts = name.split('/');
  return parts.length > 1 ? parts[parts.length - 2] : '';
}

function whatsappChatName(name: string, senders: Counter, me: Set<string>): string {
  // iPhone exports (_chat.txt) carry the name on their folder, or on the zip they came in ("WhatsApp Chat - Sam.zip")
  for (const candidate of [stemOf(name), parentName(name).replace(/\.zip$/i, '')]) {
    for (const pattern of CHAT_NAME) {
      const match = pattern.exec(candidate.trim());
      if (match) return match[1].trim();
    }
  }
  const others = [...senders.entries()]
    .sort((x, y) => y[1] - x[1])
    .map(([sender]) => sender)
    .filter((sender) => !me.has(casefold(sender)));
  return others[0] ?? stemOf(name);
}

/** All WhatsApp chats together: whoever writes in most of them is me (unless my name was given). */
export function whatsapp(life: FileLife, files: [string, string][]): void {
  const parsed = files.map(([name, content]) => [name, whatsappLines(content)] as const).filter(([, rows]) => rows.length);
  if (!life.me.size) {
    const presence: Counter = new Map();
    for (const [, rows] of parsed) for (const sender of new Set(rows.map(([, s]) => s))) bump(presence, sender);
    if (presence.size && parsed.length > 1) life.me.add(casefold(mostCommon(presence) as string));
  }
  for (const [name, rows] of parsed) {
    const senders: Counter = new Map();
    for (const [, sender] of rows) bump(senders, sender);
    const others = [...senders.keys()].filter((sender) => !life.me.has(casefold(sender)));
    let person = whatsappChatName(name, senders, life.me);
    if (others.length >= (life.me.size ? 2 : 3)) person += ' (group)'; // more than one other person writes: a group
    for (const [day, sender] of rows) life.message(day, person, life.me.has(casefold(sender)));
    bump(life.read, 'WhatsApp chats');
  }
}

export function locationHistory(life: FileLife, data: Json, towns: Towns): number {
  let found = 0;
  for (const item of list(data.timelineObjects).map(dict)) {
    // Takeout's Semantic Location History
    const visit = item.placeVisit;
    if (!visit) continue;
    const place = dict(dict(visit).location);
    const duration = dict(dict(visit).duration);
    const day = dayOf(duration.startTimestamp || duration.startTimestampMs);
    const town = towns.placeName((Number(place.latitudeE7) || 0) / 1e7, (Number(place.longitudeE7) || 0) / 1e7);
    const name = text(place.name) || town;
    if (day && name) {
      bump(inner(life.visits, day.slice(0, 7)), name);
      life.locate(day, town);
      found += 1;
    }
  }
  for (const segment of list(data.semanticSegments).map(dict)) {
    // the newer Timeline export from the phone
    const visit = segment.visit;
    const day = dayOf(segment.startTime);
    const latlng = text(dict(dict(dict(visit).topCandidate).placeLocation).latLng);
    const numbers = latlng.match(/-?\d+(?:\.\d+)?/g) ?? [];
    if (day && numbers.length === 2) {
      const name = towns.placeName(Number(numbers[0]), Number(numbers[1]));
      if (name) {
        bump(inner(life.visits, day.slice(0, 7)), name);
        life.locate(day, name);
        found += 1;
      }
    }
  }
  if (found) bump(life.read, 'location history files');
  return found;
}

export function facebookPosts(life: FileLife, items: unknown[]): void {
  let count = 0;
  for (const item of items.map(dict)) {
    const day = dayOf(item.timestamp);
    const texts = list(item.data)
      .filter((part) => isDict(part) && part.post)
      .map((part) => readable(text((part as Json).post)));
    if (day && texts.length) {
      add(life.posts, day.slice(0, 7), [day, 'Facebook', texts.join(' ')]);
      count += 1;
    }
  }
  bump(life.read, 'Facebook posts', count);
}

export function instagramPosts(life: FileLife, items: unknown[]): void {
  let count = 0;
  for (const item of items.map(dict)) {
    const media = list(item.media);
    const first = dict(media[0]);
    const day = dayOf(item.creation_timestamp || (media.length ? first.creation_timestamp : null));
    const caption = readable(text(item.title || (media.length ? first.title : '') || ''));
    if (day) {
      add(life.posts, day.slice(0, 7), [day, 'Instagram', caption || '(a post without a caption)']);
      count += 1;
    }
  }
  bump(life.read, 'Instagram posts', count);
}

/** Messenger and Instagram chats (message_1.json in each chat's folder). Whoever is in every chat is me. */
export function metaThreads(life: FileLife, threads: [string, Json][]): void {
  if (!life.me.size) {
    const presence: Counter = new Map();
    for (const [, data] of threads) {
      for (const name of new Set(list(data.participants).map((p) => readable(text(dict(p).name))))) bump(presence, name);
    }
    if (presence.size && threads.length > 1) life.me.add(casefold(mostCommon(presence) as string));
  }
  for (const [name, data] of threads) {
    const where = name.toLowerCase().includes('instagram') ? 'Instagram chats' : 'Messenger chats';
    const people = list(data.participants).map((p) => readable(text(dict(p).name)));
    const others = people.filter((person) => !life.me.has(casefold(person)));
    const person =
      people.length === 2 && others.length ? others[0] : `${readable(text(data.title || '')) || others.slice(0, 3).join(', ')} (group)`;
    for (const message of list(data.messages).map(dict)) {
      const day = dayOf(message.timestamp_ms);
      if (day) life.message(day, person, life.me.has(casefold(readable(text(message.sender_name)))));
    }
    bump(life.read, where);
  }
}

const TWEET_DATE = /^([A-Za-z]{3}) ([A-Za-z]{3}) (\d{1,2}) (\d{1,2}):(\d{1,2}):(\d{1,2}) ([+-]\d{4}) (\d{4})$/;

/** X/Twitter archive (data/tweets.js). Retweets are other people's words, so they're left out. */
export function twitter(life: FileLife, content: string): void {
  const start = content.indexOf('=');
  if (start < 0) throw new Error('not an X archive');
  const items = JSON.parse(content.slice(start + 1)) as unknown[];
  for (const raw of items) {
    const item = dict(raw);
    const tweet = 'tweet' in item ? dict(item.tweet) : item;
    const words = text(tweet.full_text || tweet.text || '');
    const when = TWEET_DATE.exec(text(tweet.created_at));
    const month = when ? SHORT.indexOf(when[2][0].toUpperCase() + when[2].slice(1).toLowerCase()) + 1 : 0;
    const day = when && month ? realDate(Number(when[8]), month, Number(when[3])) : null;
    if (!day) continue;
    if (words.startsWith('RT @')) {
      bump(life.read, 'retweets left out');
      continue;
    }
    add(life.posts, day.slice(0, 7), [day, 'X', unescapeHtml(words)]);
    bump(life.read, 'X posts');
  }
}

export function calendarEvents(life: FileLife, content: string): void {
  const unfolded = content.replace(/\r+\n/g, '\n').replace(/\n[ \t]/g, ''); // long lines are folded in .ics files
  for (const block of unfolded.matchAll(/BEGIN:VEVENT([\s\S]*?)END:VEVENT/g)) {
    const start = /^DTSTART[^:\n]*:(\d{4})(\d{2})(\d{2})/m.exec(block[1]);
    const summary = /^SUMMARY[^:\n]*:([^\n]*)$/m.exec(block[1]);
    if (start) {
      const day = `${start[1]}-${start[2]}-${start[3]}`;
      const title = summary ? summary[1].trim().replace(/\\([,;\\])/g, '$1').replace(/\\n/g, ' ') : '(no title)';
      add(life.calendar, day.slice(0, 7), [day, title]);
      bump(life.read, 'calendar events');
    }
  }
}

export function spotify(life: FileLife, items: unknown[]): void {
  for (const item of items.map(dict)) {
    const artist = text(item.master_metadata_album_artist_name || item.artistName);
    const day = dayOf(item.ts || text(item.endTime || '').slice(0, 10));
    const minutes = (Number(item.ms_played || item.msPlayed || 0) || 0) / 60000;
    if (artist && day && minutes >= 0.5) {
      bump(inner(life.music, day.slice(0, 7)), artist, minutes);
      bump(life.read, 'songs played (Spotify)');
    }
  }
}

/** Google's "My Activity" files from Takeout: videos watched on YouTube, and what was searched for. */
export function youtube(life: FileLife, items: unknown[]): void {
  for (const item of items.map(dict)) {
    const title = text(item.title ?? '');
    if (title.startsWith('Searched for ') && !item.details) {
      const day = dayOf(item.time);
      if (day) {
        bump(inner(life.searches, day.slice(0, 7)), squash(title.slice('Searched for '.length)).slice(0, 120));
        bump(life.read, 'searches');
      }
      continue;
    }
    if (item.details || !list(item.subtitles).length || !title.startsWith('Watched')) continue; // ads, removed videos, pages
    const day = dayOf(item.time);
    if (day) {
      const first = dict(list(item.subtitles)[0]);
      bump(inner(life.watched, day.slice(0, 7)), 'name' in first ? text(first.name) : 'YouTube');
      bump(life.read, 'YouTube videos watched');
    }
  }
}

export function netflix(life: FileLife, content: string): void {
  for (const row of csvRecords(content)) {
    const title = (row.Title || '').split(':')[0].trim(); // "Dark: Season 1: Secrets" is Dark
    const stamp = (row['Start Time'] || row.Date || '').trim();
    let day: string | null = null;
    let parts: string[];
    if (/^\d{4}-\d{2}-\d{2}/.test(stamp)) day = stamp.slice(0, 10);
    else if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(stamp)) {
      parts = stamp.split('/'); // the website's file: month/day/year
      day = `${parts[2].length === 2 ? `20${parts[2]}` : parts[2]}-${pad(Number(parts[0]))}-${pad(Number(parts[1]))}`;
    } else if (/^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(stamp)) {
      parts = stamp.split('.'); // day.month.year in many countries
      day = `${parts[2].length === 2 ? `20${parts[2]}` : parts[2]}-${pad(Number(parts[1]))}-${pad(Number(parts[0]))}`;
    }
    if (title && day) {
      bump(inner(life.watched, day.slice(0, 7)), title);
      bump(life.read, 'Netflix titles watched');
    }
  }
}

export function goodreads(life: FileLife, content: string): void {
  for (const row of csvRecords(content)) {
    const stamp = (row['Date Read'] || '').trim().replace(/\//g, '-');
    if (/^\d{4}-\d{2}-\d{2}/.test(stamp) && row.Title) {
      add(life.books, stamp.slice(0, 7), [stamp.slice(0, 10), row.Title.trim(), (row.Author || '').trim()]);
      bump(life.read, 'books read');
    }
  }
}

function monthOf(value: string | undefined): string | null {
  const v = (value || '').trim();
  let found = /^([A-Za-z]{3}) (\d{4})$/.exec(v);
  if (found) {
    const index = SHORT.findIndex((name) => name.toLowerCase() === found![1].toLowerCase());
    if (index >= 0) return `${found[2]}-${pad(index + 1)}`;
  }
  found = /^(\d{4})$/.exec(v);
  return found ? `${found[1]}-01` : null;
}

export function linkedinPositions(life: FileLife, content: string): void {
  for (const row of csvRecords(content)) {
    const company = (row['Company Name'] || '').trim();
    const title = (row.Title || '').trim();
    const started = monthOf(row['Started On']);
    const finished = monthOf(row['Finished On']);
    if (started && company) add(life.work, started, [started, title ? `Started as ${title} at ${company}` : `Started at ${company}`]);
    if (finished && company) add(life.work, finished, [finished, `Left ${company}`]);
    if (started || finished) bump(life.read, 'LinkedIn positions');
  }
}

export function keepNote(life: FileLife, data: Json): void {
  if (data.isTrashed) return;
  const ms = Math.floor(Number(data.createdTimestampUsec ?? 0) / 1000);
  if (Number.isNaN(ms)) throw new Error('not a Keep note');
  const day = dayOf(ms || null);
  let note = text(data.title || '').trim() || squash(text(data.textContent || '')).slice(0, 120);
  if (!note && list(data.listContent).length) {
    note = list(data.listContent)
      .slice(0, 5)
      .map((item) => text(dict(item).text ?? ''))
      .join(', ');
  }
  if (day && note) {
    add(life.kept, day.slice(0, 7), [day, note]);
    bump(life.read, 'Keep notes');
  }
}

/** Android text messages saved by the "SMS Backup & Restore" app. Numbers never reach the page. */
export function textMessages(life: FileLife, content: string): void {
  for (const sms of xmlElements(content, 'sms')) {
    const day = dayOf(sms.date);
    const name = sms.contact_name || '';
    const person = name && name !== '(Unknown)' ? name : 'an unknown number';
    if (day) {
      life.message(day, person, sms.type === '2');
      bump(life.read, 'text messages');
    }
  }
}

export function instagramStories(life: FileLife, items: unknown[]): void {
  for (const item of items.map(dict)) {
    const day = dayOf(item.creation_timestamp);
    if (day) {
      add(life.stories, day.slice(0, 7), [day, squash(readable(text(item.title || '')))]);
      bump(life.read, 'Instagram stories');
    }
  }
}

/** Comments I wrote on Instagram posts and reels: string_map_data with Comment, Media Owner and Time. */
export function instagramComments(life: FileLife, items: unknown[]): void {
  for (const item of items.map(dict)) {
    const fields = dict(item.string_map_data);
    const said = readable(text(dict(fields.Comment).value || ''));
    const day = dayOf(dict(fields.Time).timestamp);
    const owner = readable(text(dict(fields['Media Owner']).value || ''));
    if (day && said.trim()) {
      add(life.comments, day.slice(0, 7), [day, `Instagram${owner ? `, on ${owner}` : ''}`, squash(said)]);
      bump(life.read, 'comments I wrote');
    }
  }
}

/** Comments I wrote on Facebook (comments_v2). */
export function facebookComments(life: FileLife, items: unknown[]): void {
  for (const item of items.map(dict)) {
    const day = dayOf(item.timestamp);
    const texts = list(item.data)
      .filter(isDict)
      .map((part) => readable(text(dict(part.comment).comment || '')));
    const said = squash(texts.join(' '));
    if (day && said) {
      add(life.comments, day.slice(0, 7), [day, 'Facebook', said]);
      bump(life.read, 'comments I wrote');
    }
  }
}

/** Flo's own data download: the day each period started. */
export function flo(life: FileLife, data: Json): void {
  for (const cycle of list(dict(data.operationalData).cycles)) {
    const day = dayOf(text(dict(cycle).period_start_date || '').slice(0, 10));
    if (day) {
      add(life.periods, day.slice(0, 7), day);
      bump(life.read, 'periods (Flo)');
    }
  }
}

/** A ChatGPT export (conversations.json): when each conversation started and what it was called. */
export function aiChats(life: FileLife, items: unknown[]): void {
  for (const item of items.map(dict)) {
    const day = dayOf(item.create_time);
    if (day) {
      add(life.asked, day.slice(0, 7), [day, squash(text(item.title || '(no title)')).slice(0, 160)]);
      bump(life.read, 'AI chats');
    }
  }
}

/** A time tracker's CSV (aTimeLogger and similar): Activity type, Duration, From. The totals at the end have no date. */
export function timeTracker(life: FileLife, content: string): void {
  for (const row of csvRecords(content)) {
    const day = stampDay(row.From);
    const parts = (row.Duration || '').match(/\d+/g) ?? [];
    const activity = (row['Activity type'] || '').trim();
    if (day && activity && parts.length >= 2) {
      const hours = Number(parts[0]) + Number(parts[1]) / 60 + (parts.length > 2 ? Number(parts[2]) / 3600 : 0);
      bump(inner(life.hours, day.slice(0, 7)), activity, hours);
      bump(life.read, 'time tracker entries');
    }
  }
}

/** A mood diary's CSV (Daylio, DailyBean and similar): a date, a mood, and sometimes a few words. */
export function moodDiary(life: FileLife, content: string): void {
  for (const raw of csvRecords(content)) {
    const row: Record<string, string> = {};
    for (const [key, value] of Object.entries(raw)) row[(key || '').trim().toLowerCase()] = (value || '').trim();
    const day = stampDay(row.full_date || row.date);
    if (!day || !row.mood) continue;
    add(life.moods, day.slice(0, 7), [day, row.mood]);
    const words = [row.note_title, row.note || row.short_diary || row.diary].filter(Boolean).join(' ');
    if (words) add(life.diary, day.slice(0, 7), [day, squash(words)]);
    bump(life.read, 'mood diary days');
  }
}

export function myEvents(life: FileLife, content: string): void {
  for (const row of csvRecords(content)) {
    const day = (row.date || '').trim();
    if (/^\d{4}(-\d{2}(-\d{2})?)?$/.test(day) && (row.title || '').trim()) {
      // "1977" stays a year: it shows with the year, not under January
      add(life.notes, day.slice(0, 7), [day, (row.title as string).trim(), (row.note || '').trim()]);
      bump(life.read, 'notes of my own');
    }
  }
}

/** my_homes.csv: place,from,until (until can be empty: you still live there). */
export function readHomes(content: string): [string, string, string][] {
  const told: [string, string, string][] = [];
  for (const row of csvRecords(content)) {
    const [place, from, until] = ['place', 'from', 'until'].map((key) => (row[key] || '').trim());
    if (place && from) told.push([place, from, until]);
  }
  return told;
}

/** my_trips.csv: from,until,note. The days from "from" to "until" were one trip; the note is optional and describes it. */
export function readTrips(content: string): [string, string, string][] {
  const told: [string, string, string][] = [];
  for (const row of csvRecords(content)) {
    const [start, end, note] = ['from', 'until', 'note'].map((key) => (row[key] || '').trim());
    const real = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && realDate(Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10))) === day;
    if (real(start) && real(end) && start <= end) told.push([start, end, note]);
  }
  return told;
}

// ---------- which files, in which order ----------

/** A file Lifekeeper might read: its path (as in the export, "instagram.zip/your_activity/…/posts_1.json") and its bytes. */
export type ExportFile = { name: string; read: () => Promise<Uint8Array> | Uint8Array };

/** Program and cache folders, hidden folders and video thumbnails stay out (lifekeeper.py: entries). */
export function kept(name: string, skipped: Counter): boolean {
  const parts = name.split('/');
  const folders = parts.slice(0, -1);
  if (folders.some((folder) => folder.startsWith('.') || SKIP_DIRS.has(folder.toLowerCase()))) {
    bump(skipped, 'files in program, cache or hidden folders');
    return false;
  }
  if (parts[parts.length - 1].toLowerCase().endsWith('_thumb.jpg')) {
    bump(skipped, 'video thumbnails');
    return false;
  }
  return true;
}

export function suffixOf(name: string): string {
  const base = baseName(name);
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot).toLowerCase() : '';
}

/** Files the readers below can use. Everything else in a download (photos, videos, web pages) isn't kept on the phone. */
export function wanted(name: string): boolean {
  const suffix = suffixOf(name);
  return ['.txt', '.csv', '.ics', '.json', '.js', '.xml'].includes(suffix);
}

/** What all the files say together: lifekeeper.py's read_all, without photos. Files are read in the order given. */
export async function readFiles(files: ExportFile[], me: string[], towns: Towns, life = new FileLife(me)): Promise<FileLife> {
  const whatsappFiles: [string, string][] = [];
  const threads: [string, Json][] = [];
  for (const { name, read } of files) {
    const lower = name.toLowerCase();
    const suffix = suffixOf(lower);
    const base = baseName(lower);
    try {
      if (PHOTO_TYPES.has(suffix)) {
        bump(life.skipped, 'photos in downloads (Lifekeeper reads the photos on your iPhone)');
      } else if (suffix === '.txt' && (lower.includes('whatsapp') || lower === '_chat.txt' || lower.endsWith('/_chat.txt'))) {
        whatsappFiles.push([name, decode(await read(), true)]);
      } else if (base === 'my_events.csv') {
        myEvents(life, decode(await read()));
      } else if (base === 'my_homes.csv') {
        life.toldHomes.push(...readHomes(decode(await read())));
      } else if (base === 'my_trips.csv') {
        life.toldTrips.push(...readTrips(decode(await read())));
      } else if (base === 'viewingactivity.csv' || base === 'netflixviewinghistory.csv') {
        netflix(life, decode(await read()));
      } else if (base === 'goodreads_library_export.csv') {
        goodreads(life, decode(await read()));
      } else if (base === 'positions.csv') {
        linkedinPositions(life, decode(await read()));
      } else if (base === 'tweets.js' || base === 'tweet.js') {
        twitter(life, decode(await read(), true));
      } else if (suffix === '.ics') {
        calendarEvents(life, decode(await read(), true));
      } else if (suffix === '.csv') {
        // told apart by their first line
        const content = decode(await read());
        const firstLine = content.split('\n', 1)[0];
        const columns = new Set(firstLine.split(',').map((column) => column.trim().replace(/^"+|"+$/g, '').toLowerCase()));
        if (columns.has('activity type') && columns.has('duration') && columns.has('from')) timeTracker(life, content);
        else if (columns.has('mood') && (columns.has('full_date') || columns.has('date'))) moodDiary(life, content);
      } else if (suffix === '.xml') {
        const bytes = await read();
        if (decode(bytes.subarray(0, 2000), true).includes('<smses')) textMessages(life, decode(bytes, true));
      } else if (suffix === '.mbox') {
        bump(life.skipped, 'mailboxes (Lifekeeper on a computer reads them)');
      } else if (suffix === '.json') {
        readJson(life, name, JSON.parse(decode(await read(), true)), threads, towns);
      }
    } catch {
      bump(life.skipped, `unreadable ${suffix || 'files'}`);
    }
  }
  whatsapp(life, whatsappFiles);
  metaThreads(life, threads);
  return life;
}

function readJson(life: FileLife, name: string, data: unknown, threads: [string, Json][], towns: Towns): void {
  const first = Array.isArray(data) && data.length && isDict(data[0]) ? (data[0] as Json) : {};
  if (isDict(data) && data.lifekeeper === 'snapshot') return mergeSnapshot(life, data);
  if (isDict(data) && ('photoTakenTime' in data || 'geoData' in data)) return; // a photo's own .json
  if (isDict(data) && Array.isArray(data.ig_stories)) return instagramStories(life, data.ig_stories);
  if (isDict(data) && Array.isArray(data.comments_reels_comments)) return instagramComments(life, data.comments_reels_comments);
  if (isDict(data) && Array.isArray(data.comments_v2)) return facebookComments(life, data.comments_v2);
  if (isDict(data) && Array.isArray(dict(data.operationalData).cycles)) return flo(life, data);
  if ('string_map_data' in first && 'Comment' in dict(first.string_map_data)) return instagramComments(life, data as unknown[]);
  if (isDict(data) && 'participants' in data && Array.isArray(data.messages)) threads.push([name, data]);
  else if (isDict(data) && (isDict(data.chats) || (truthy(data.messages) && 'type' in data))) telegram(life, data);
  else if (isDict(data) && ('timelineObjects' in data || 'semanticSegments' in data)) locationHistory(life, data, towns);
  else if (isDict(data) && 'createdTimestampUsec' in data) keepNote(life, data);
  else if ('timestamp' in first && 'data' in first) facebookPosts(life, data as unknown[]);
  else if ('media' in first) instagramPosts(life, data as unknown[]);
  else if ('ms_played' in first || 'msPlayed' in first) spotify(life, data as unknown[]);
  else if ('header' in first && 'time' in first) youtube(life, data as unknown[]);
  else if ('mapping' in first && 'create_time' in first) aiChats(life, data as unknown[]);
}

/** Python's truthiness, for the values a JSON file holds. */
function truthy(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (isDict(value)) return Object.keys(value).length > 0;
  return !!value;
}

// ---------- keeping it ----------

/** FileLife as plain JSON, keeping every order (Maps become lists of pairs). */
export function lifeToJson(life: FileLife): unknown {
  const pairs = <T,>(map: Map<string, T>, each: (value: T) => unknown = (v) => v) => [...map].map(([k, v]) => [k, each(v)]);
  const nested = (map: Map<string, Counter>) => pairs(map, (c) => pairs(c));
  return {
    me: [...life.me].sort(),
    visits: nested(life.visits),
    sent: pairs(life.sent),
    talk: nested(life.talk),
    people: pairs(life.people, (card) => ({ ...card })),
    posts: pairs(life.posts),
    notes: pairs(life.notes),
    work: pairs(life.work),
    music: nested(life.music),
    watched: nested(life.watched),
    books: pairs(life.books),
    calendar: pairs(life.calendar),
    kept: pairs(life.kept),
    searches: nested(life.searches),
    asked: pairs(life.asked),
    hours: nested(life.hours),
    moods: pairs(life.moods),
    diary: pairs(life.diary),
    stories: pairs(life.stories),
    comments: pairs(life.comments),
    periods: pairs(life.periods),
    read: pairs(life.read),
    skipped: pairs(life.skipped),
    located: nested(life.located),
    told_homes: life.toldHomes,
    told_trips: life.toldTrips,
    photo_months: [...life.photoMonths].map(([month, { photos, places }]) => [month, photos, pairs(places)]),
    countries: pairs(life.countries),
  };
}

export function lifeFromJson(json: unknown): FileLife {
  const data = json as Record<string, unknown[]>;
  const life = new FileLife();
  const maps = <T,>(key: string, each: (value: unknown) => T = (v) => v as T) =>
    new Map((data[key] ?? []).map((entry) => [(entry as [string, unknown])[0], each((entry as [string, unknown])[1])]));
  const counters = (key: string) => maps(key, (v) => new Map(v as [string, number][]));
  life.me = new Set((data.me ?? []) as string[]);
  life.visits = counters('visits');
  life.sent = maps('sent');
  life.talk = counters('talk');
  life.people = maps('people');
  life.posts = maps('posts');
  life.notes = maps('notes');
  life.work = maps('work');
  life.music = counters('music');
  life.watched = counters('watched');
  life.books = maps('books');
  life.calendar = maps('calendar');
  life.kept = maps('kept');
  life.searches = counters('searches');
  life.asked = maps('asked');
  life.hours = counters('hours');
  life.moods = maps('moods');
  life.diary = maps('diary');
  life.stories = maps('stories');
  life.comments = maps('comments');
  life.periods = maps('periods');
  life.read = maps('read');
  life.skipped = maps('skipped');
  life.located = counters('located');
  life.toldHomes = (data.told_homes ?? []) as [string, string, string][];
  life.toldTrips = (data.told_trips ?? []) as [string, string, string][];
  life.photoMonths = new Map(
    ((data.photo_months ?? []) as [string, number, [string, number][]][]).map(([month, photos, places]) => [month, { photos, places: new Map(places) }]),
  );
  life.countries = maps('countries');
  return life;
}

// ---------- a snapshot from a computer ----------

export const SNAPSHOT_VERSION = 1;

/** A snapshot is what Lifekeeper on a computer read (lifekeeper.py --snapshot, or Claudia), as one file. It is added to
 * what the downloads on the phone say, like one more download: counts add up, lists join, people's first and last days
 * widen. Photos in it are counts by month; buildLife uses them only for months without photos on this phone. */
export function mergeSnapshot(life: FileLife, data: Json): void {
  if (Number(data.version) > SNAPSHOT_VERSION) throw new Error('This file was made by a newer Lifekeeper.');
  const other = lifeFromJson(data);
  for (const name of other.me) life.me.add(name);
  for (const key of ['visits', 'talk', 'music', 'watched', 'searches', 'hours', 'located'] as const) {
    for (const [outer, counter] of other[key]) {
      const into = inner(life[key], outer);
      for (const [k, n] of counter) bump(into, k, n);
    }
  }
  for (const [month, n] of other.sent) bump(life.sent, month, n);
  for (const [what, n] of other.read) if (what !== 'photos' && what !== 'trips') bump(life.read, what, n); // worked out again here
  for (const [why, n] of other.skipped) bump(life.skipped, why, n);
  for (const key of ['posts', 'notes', 'work', 'books', 'calendar', 'kept', 'asked', 'moods', 'diary', 'stories', 'comments', 'periods'] as const) {
    for (const [month, items] of other[key] as Map<string, unknown[]>) for (const item of items) add(life[key] as Map<string, unknown[]>, month, item);
  }
  for (const [person, card] of other.people) {
    const mine = life.people.get(person);
    if (!mine) life.people.set(person, { ...card });
    else {
      if (card.first < mine.first) mine.first = card.first;
      if (card.last > mine.last) mine.last = card.last;
      mine.messages += card.messages;
      mine.mine += card.mine;
    }
  }
  life.toldHomes.push(...other.toldHomes);
  life.toldTrips.push(...other.toldTrips);
  for (const [month, { photos, places }] of other.photoMonths) {
    const into = within(life.photoMonths, month, () => ({ photos: 0, places: new Map() }));
    into.photos += photos;
    for (const [place, n] of places) bump(into.places, place, n);
  }
  for (const [town, country] of other.countries) if (!life.countries.has(town)) life.countries.set(town, country);
  bump(life.read, 'snapshots from a computer');
}

export { dayFromNumber };
