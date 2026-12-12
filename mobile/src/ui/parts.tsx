// What a month shows, on the year screen and on its own, in the page's order: your notes first, then trips, work,
// where you were, who you talked to, what you listened to, watched and read, and then the longer lists, folded.
// Each line starts with a small colored icon instead of a word, so a month reads at a glance.

import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, useWindowDimensions, View } from 'react-native';

import { count, span, when } from '../core/dates.ts';
import { moodLine, tripPlaces, type Life, type MonthView, type Note, type YearView } from '../core/life.ts';
import type { Trip } from '../core/places.ts';
import { Icon, T, Thumb, type IconName } from './kit';
import { useLife } from './LifeContext';
import { hue, space, useColors, type Hue } from './theme';

/** A row of photos that fills the width it's given: the same size in every card, however many there are. */
export function Strip({ ids, n = 4, onPress }: { ids: string[]; n?: number; onPress?: (id: string) => void }) {
  const { photos, source } = useLife();
  const window = useWindowDimensions();
  const [width, setWidth] = useState(Math.min(window.width, 700) - space.gutter * 2 - 38); // a card's inside, until measured
  const gap = 6;
  const size = Math.max(0, Math.floor((width - gap * (n - 1)) / n));
  if (!ids.length) return null;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', gap }}>
      {ids.slice(0, n).map((id) => (
        <Thumb
          key={id}
          id={id}
          size={size}
          radius={10}
          sample={source === 'sample'}
          place={photos.get(id)?.place}
          onPress={onPress ? () => onPress(id) : undefined}
        />
      ))}
    </View>
  );
}

/**
 * The cover of a year or a trip: one big photo and two small ones beside it, edge to edge across the top of its card.
 * With one or two photos it uses what there is.
 */
export function Mosaic({ ids, height = 190, width: given }: { ids: string[]; height?: number; width?: number }) {
  const { photos, source } = useLife();
  const window = useWindowDimensions();
  const width = given ?? Math.min(window.width, 700) - space.gutter * 2 - 2;
  const sample = source === 'sample';
  const gap = 3;
  if (!ids.length) return null;
  const place = (id: string) => photos.get(id)?.place;
  if (ids.length === 1) return <Thumb id={ids[0]} size={width} height={height} radius={0} sample={sample} place={place(ids[0])} />;
  const big = Math.round(width * 0.62);
  const side = width - big - gap;
  const small = ids.length >= 3 ? (height - gap) / 2 : height;
  return (
    <View style={{ flexDirection: 'row', gap, width, height }}>
      <Thumb id={ids[0]} size={big} height={height} radius={0} sample={sample} place={place(ids[0])} />
      <View style={{ gap }}>
        {ids.slice(1, 3).map((id) => (
          <Thumb key={id} id={id} size={side} height={small} radius={0} sample={sample} place={place(id)} />
        ))}
      </View>
    </View>
  );
}

/** A few photos spread across the year, not four from January. */
export function pickAcross(year: YearView, n: number): string[] {
  const months = year.months.filter((m) => m.photoIds.length);
  if (!months.length) return [];
  const picked: string[] = [];
  for (let i = 0; i < n && i < months.length * 3; i++) {
    const month = months[Math.floor((i * months.length) / n) % months.length];
    const id = month.photoIds[Math.floor((month.photoIds.length * ((i % 3) + 1)) / 4)];
    if (id && !picked.includes(id)) picked.push(id);
  }
  return picked;
}

/** A few photos from a trip's days, spread from the first day to the last. */
export function tripPhotos(trip: Trip, life: Life, photos: Map<string, { day: string }>, n: number): string[] {
  const ids: string[] = [];
  let month = trip.start.slice(0, 7);
  const last = trip.end.slice(0, 7);
  while (month <= last) {
    for (const id of life.months.get(month)?.photoIds ?? []) {
      const day = photos.get(id)?.day;
      if (day && trip.start <= day && day <= trip.end) ids.push(id);
    }
    const [y, m] = month.split('-').map(Number);
    month = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  }
  if (ids.length <= n) return ids;
  return Array.from({ length: n }, (_, i) => ids[Math.floor((i * ids.length) / n)]);
}

export function NoteLine({ note, showDate = true }: { note: Note; showDate?: boolean }) {
  const c = useColors();
  const open = () =>
    note.fromFile
      ? Alert.alert(note.title, 'This note comes from my_events.csv in your downloads. To change it, change that file and add it again.')
      : router.push({ pathname: '/note', params: { id: note.id } });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={note.fromFile ? undefined : 'Change this note'}
      onPress={open}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: 10,
        backgroundColor: c.note,
        borderRadius: 14,
        borderCurve: 'continuous',
        padding: 12,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ paddingTop: 2 }}>
        <Icon name="note" size={15} color={hue.note} />
      </View>
      <T kind="small" style={{ flex: 1 }}>
        <T kind="small" style={{ fontWeight: '700' }}>
          {note.title}
        </T>
        {note.note ? `: ${note.note}` : ''}
        {showDate && note.date.length > 4 ? <T kind="small" soft>{`  ${when(note.date)}`}</T> : null}
      </T>
    </Pressable>
  );
}

/** One fact of a month: a small colored icon, then the fact ("Berlin (12 photos)"). The label is for screen readers. */
export function Fact({ label, icon, tint, children }: { label: string; icon: IconName; tint: Hue; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }} accessible accessibilityLabel={label}>
      <View style={{ width: 20, alignItems: 'center', paddingTop: 2 }}>
        <Icon name={icon} size={15} color={hue[tint]} />
      </View>
      <T kind="small" style={{ flex: 1 }}>
        {children}
      </T>
    </View>
  );
}

/** A list that opens on a tap: long or personal lists stay closed until asked for, with a glimpse of the first one. */
export function Folded({
  icon,
  tint,
  noun,
  items,
  glimpse,
}: {
  icon: IconName;
  tint: Hue;
  noun: [string, string];
  items: { key: string; when?: string; text: string }[];
  glimpse: string;
}) {
  const [open, setOpen] = useState(false);
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} hitSlop={6}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 20, alignItems: 'center', paddingTop: 2 }}>
            <Icon name={icon} size={15} color={hue[tint]} />
          </View>
          <T kind="small" style={{ flex: 1 }} lines={open ? undefined : 1}>
            {count(items.length, noun[0], noun[1])}
            <T kind="small" soft>
              {open ? '' : `  ${glimpse}`}
            </T>
          </T>
          <T kind="small" style={{ color: c.accent, fontWeight: '600' }}>
            {open ? 'less' : 'more'}
          </T>
        </View>
      </Pressable>
      {open
        ? items.map((item) => (
            <View key={item.key} style={{ flexDirection: 'row', gap: 10, paddingLeft: 30 }}>
              <T kind="small" style={{ flex: 1 }}>
                {item.when ? <T kind="small" soft>{`${item.when}  `}</T> : null}
                {item.text}
              </T>
            </View>
          ))
        : null}
    </View>
  );
}

/** "Jan 2019 – Aug 2025", or "Jan 2019 – now" while it lasts. */
export function period(from: string, until: string): string {
  const a = when(from);
  const b = until ? when(until) : 'now';
  return a === b ? a : `${a} – ${b}`;
}

export function tripLine(trip: Trip): string {
  const facts = [span(trip.start, trip.end), count(trip.days, 'day')];
  if (trip.photos) facts.push(count(trip.photos, 'photo'));
  return facts.join(', ');
}

export function TripLine({ trip }: { trip: Trip }) {
  return (
    <Fact label="trip" icon="trip" tint="trip">
      <T kind="small" style={{ fontWeight: '700' }}>
        {tripPlaces(trip)}
      </T>
      {trip.countries.length ? <T kind="small" soft>{` (${trip.countries.slice(0, 3).join(', ')})`}</T> : null}
      {trip.note ? ` · ${trip.note}` : ''}
      <T kind="small" soft>{`  ${tripLine(trip)}`}</T>
    </Fact>
  );
}

/** Python's f"{x:,.0f}": an exact half rounds to even. */
function whole(x: number): string {
  const doubled = x * 2;
  const rounded = Number.isInteger(doubled) && Math.abs(doubled) % 2 === 1 ? 2 * Math.round(x / 2) : Math.round(x);
  return rounded.toLocaleString('en-US');
}

function counts(items: [string, number][], limit: number, unit: string) {
  return items.slice(0, limit).map(([name, n], i) => (
    <T kind="small" key={name}>
      {i ? ', ' : ''}
      {name}
      <T kind="small" soft>{` (${count(n, unit)})`}</T>
    </T>
  ));
}

const names = (items: [string, number][], limit: number) =>
  items
    .slice(0, limit)
    .map(([name]) => name)
    .join(', ');

const cut = (text: string, length: number) => (text.length > length ? `${text.slice(0, length)}…` : text);

export function MonthFacts({ month }: { month: MonthView }) {
  const time = month.hours.filter(([, h]) => h >= 0.5).slice(0, 4);
  const captions = month.stories.filter(([, caption]) => caption);
  return (
    <View style={{ gap: 9 }}>
      {month.notes.map((note) => (
        <NoteLine key={note.id} note={note} />
      ))}
      {month.trips.map((trip) => (
        <TripLine key={trip.start} trip={trip} />
      ))}
      {month.work.map(([day, what]) => (
        <Fact key={day + what} label="work" icon="work" tint="work">
          {what}
          <T kind="small" soft>
            {' (LinkedIn)'}
          </T>
        </Fact>
      ))}
      {month.places.length ? (
        <Fact label="where" icon="place" tint="place">
          {counts(month.places, 4, 'photo')}
        </Fact>
      ) : month.photos ? (
        <Fact label="photos" icon="photo" tint="photo">
          {count(month.photos, 'photo')}
        </Fact>
      ) : null}
      {month.visited.length ? (
        <Fact label="visited" icon="visited" tint="place">
          {names(month.visited, 6)}
        </Fact>
      ) : null}
      {month.talk.length ? (
        <Fact label="talked with" icon="message" tint="people">
          {counts(month.talk, 3, 'message')}
        </Fact>
      ) : null}
      {month.music.length ? (
        <Fact label="listened to" icon="music" tint="music">
          {names(month.music, 3)}
        </Fact>
      ) : null}
      {month.watched.length ? (
        <Fact label="watched" icon="watch" tint="watch">
          {names(month.watched, 3)}
        </Fact>
      ) : null}
      {month.books.map(([day, title, author]) => (
        <Fact key={day + title} label="read" icon="book" tint="book">
          {title}
          {author ? <T kind="small" soft>{` by ${author}`}</T> : null}
        </Fact>
      ))}
      {time.length ? (
        <Fact label="time" icon="time" tint="time">
          {time.map(([activity, hours], i) => (
            <T kind="small" key={activity}>
              {i ? ', ' : ''}
              {activity}
              <T kind="small" soft>{` (${whole(hours)} h)`}</T>
            </T>
          ))}
        </Fact>
      ) : null}
      {month.moods.length ? (
        <Fact label="mood" icon="mood" tint="mood">
          {moodLine(month.moods)}
        </Fact>
      ) : null}
      {month.periods.length ? (
        <Fact label="period" icon="cycle" tint="mood">
          {`Period: ${month.periods.map(when).join(', ')}`}
        </Fact>
      ) : null}
      {month.diary.length ? (
        <Folded
          icon="diary"
          tint="note"
          noun={['diary day', 'diary days']}
          glimpse={cut(month.diary[0][1], 70)}
          items={month.diary.map(([day, text], i) => ({ key: `${day}${i}`, when: when(day), text: cut(text, 600) }))}
        />
      ) : null}
      {month.calendar.length ? (
        <Folded
          icon="calendar"
          tint="calendar"
          noun={['event', 'events']}
          glimpse={cut(month.calendar[0][1], 70)}
          items={month.calendar.map(([day, text], i) => ({ key: `${day}${i}`, when: when(day), text: cut(text, 200) }))}
        />
      ) : null}
      {month.kept.length ? (
        <Folded
          icon="note"
          tint="note"
          noun={['kept note', 'kept notes']}
          glimpse={cut(month.kept[0][1], 70)}
          items={month.kept.map(([day, text], i) => ({ key: `${day}${i}`, when: when(day), text: cut(text, 300) }))}
        />
      ) : null}
      {captions.length ? (
        <Folded
          icon="camera"
          tint="post"
          noun={['story', 'stories']}
          glimpse={cut(captions[0][1], 70)}
          items={captions.map(([day, text], i) => ({ key: `${day}${i}`, when: when(day), text: cut(text, 300) }))}
        />
      ) : month.stories.length ? (
        <Fact label="stories" icon="camera" tint="post">
          {count(month.stories.length, 'story', 'stories')}
        </Fact>
      ) : null}
      {month.comments.length ? (
        <Folded
          icon="post"
          tint="post"
          noun={['comment', 'comments']}
          glimpse={cut(month.comments[0][2], 70)}
          items={month.comments.map(([day, where, text], i) => ({ key: `${day}${i}`, when: `${when(day)} · ${where}`, text: cut(text, 400) }))}
        />
      ) : null}
      {month.searches.length ? (
        <Folded
          icon="search"
          tint="search"
          noun={['search', 'searches']}
          glimpse={cut(month.searches[0][0], 70)}
          items={month.searches.slice(0, 40).map(([query, n]) => ({ key: query, text: n > 1 ? `${query} (${n})` : query }))}
        />
      ) : null}
      {month.asked.length ? (
        <Folded
          icon="ai"
          tint="time"
          noun={['AI chat', 'AI chats']}
          glimpse={cut(month.asked[0][1], 70)}
          items={month.asked.map(([day, title], i) => ({ key: `${day}${i}`, when: when(day), text: title }))}
        />
      ) : null}
      {month.posts.length ? (
        <Folded
          icon="post"
          tint="post"
          noun={['post', 'posts']}
          glimpse={cut(month.posts[0][2], 70)}
          items={month.posts.map(([day, where, text], i) => ({ key: `${day}${i}`, when: `${when(day)} · ${where}`, text: cut(text, 600) }))}
        />
      ) : null}
    </View>
  );
}

/** The few facts a year card shows under its line, each with its icon. */
export function YearFacts({ year }: { year: { photos: number; messages: number; trips: number; posts: number; notes: number } }) {
  const c = useColors();
  const facts: [IconName, Hue, string][] = [];
  if (year.photos) facts.push(['photo', 'photo', count(year.photos, 'photo')]);
  if (year.messages) facts.push(['message', 'people', count(year.messages, 'message')]);
  if (year.trips) facts.push(['trip', 'trip', count(year.trips, 'trip')]);
  if (year.posts) facts.push(['post', 'post', count(year.posts, 'post')]);
  if (year.notes) facts.push(['note', 'note', count(year.notes, 'note')]);
  if (!facts.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
      {facts.map(([icon, tint, text]) => (
        <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Icon name={icon} size={13} color={hue[tint]} />
          <T kind="tiny" style={{ color: c.soft }}>
            {text}
          </T>
        </View>
      ))}
    </View>
  );
}

/** The few facts a year card shows under its line, as words (for screen readers). */
export function yearFacts(year: { photos: number; messages: number; trips: number; posts: number; notes: number }): string {
  return [
    year.photos ? count(year.photos, 'photo') : '',
    year.messages ? count(year.messages, 'message') : '',
    year.trips ? count(year.trips, 'trip') : '',
    year.posts ? count(year.posts, 'post') : '',
    year.notes ? count(year.notes, 'note') : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 12, marginTop: 4 }}>
      <T kind="subheading">{title}</T>
      {children}
    </View>
  );
}
