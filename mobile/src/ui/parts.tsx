// What a month shows, on the year screen and on its own, in the page's order: your notes first, then trips, work,
// where you were, who you talked to, what you listened to, watched and read, and then the longer lists, folded.

import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { count, span, when } from '../core/dates.ts';
import { moodLine, tripPlaces, type MonthView, type Note } from '../core/life.ts';
import type { Trip } from '../core/places.ts';
import { T } from './kit';
import { useColors } from './theme';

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
      style={({ pressed }) => ({ backgroundColor: c.note, borderRadius: 10, padding: 10, opacity: pressed ? 0.7 : 1 })}
    >
      <T kind="small">
        <T kind="small" style={{ fontWeight: '700' }}>
          {note.title}
        </T>
        {note.note ? `: ${note.note}` : ''}
        {showDate && note.date.length > 4 ? <T kind="small" soft>{`  ${when(note.date)}`}</T> : null}
      </T>
    </Pressable>
  );
}

/** "label  value": the page's way of showing a fact in a month ("where Berlin (12 photos)"). */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <T kind="small" soft style={{ width: 80 }}>
        {label}
      </T>
      <T kind="small" style={{ flex: 1 }}>
        {children}
      </T>
    </View>
  );
}

/** A list that opens on a tap: long or personal lists stay closed until asked for, with a glimpse of the first one. */
export function Folded({ label, items, glimpse }: { label: string; items: { key: string; when?: string; text: string }[]; glimpse: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} hitSlop={6}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <T kind="small" soft style={{ width: 80 }}>
            {label}
          </T>
          <T kind="small" style={{ flex: 1 }} lines={open ? undefined : 1}>
            {`${items.length} `}
            <T kind="small" soft>
              {open ? '⌃' : `· ${glimpse}`}
            </T>
          </T>
        </View>
      </Pressable>
      {open
        ? items.map((item) => (
            <View key={item.key} style={{ flexDirection: 'row', gap: 10, paddingLeft: 90 }}>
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

export function tripLine(trip: Trip): string {
  const facts = [span(trip.start, trip.end), count(trip.days, 'day')];
  if (trip.photos) facts.push(count(trip.photos, 'photo'));
  return facts.join(', ');
}

export function TripLine({ trip }: { trip: Trip }) {
  return (
    <Fact label="trip">
      <T kind="small" style={{ fontWeight: '600' }}>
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
    <View style={{ gap: 8 }}>
      {month.notes.map((note) => (
        <NoteLine key={note.id} note={note} />
      ))}
      {month.trips.map((trip) => (
        <TripLine key={trip.start} trip={trip} />
      ))}
      {month.work.map(([day, what]) => (
        <Fact key={day + what} label="work">
          {what}
          <T kind="small" soft>
            {' (LinkedIn)'}
          </T>
        </Fact>
      ))}
      {month.places.length ? (
        <Fact label="where">{counts(month.places, 4, 'photo')}</Fact>
      ) : month.photos ? (
        <Fact label="photos">{count(month.photos, 'photo')}</Fact>
      ) : null}
      {month.visited.length ? <Fact label="visited">{names(month.visited, 6)}</Fact> : null}
      {month.talk.length ? <Fact label="with">{counts(month.talk, 3, 'message')}</Fact> : null}
      {month.music.length ? <Fact label="listened">{names(month.music, 3)}</Fact> : null}
      {month.watched.length ? <Fact label="watched">{names(month.watched, 3)}</Fact> : null}
      {month.books.map(([day, title, author]) => (
        <Fact key={day + title} label="read">
          {title}
          {author ? <T kind="small" soft>{` by ${author}`}</T> : null}
        </Fact>
      ))}
      {time.length ? (
        <Fact label="time">
          {time.map(([activity, hours], i) => (
            <T kind="small" key={activity}>
              {i ? ', ' : ''}
              {activity}
              <T kind="small" soft>{` (${whole(hours)} h)`}</T>
            </T>
          ))}
        </Fact>
      ) : null}
      {month.moods.length ? <Fact label="mood">{moodLine(month.moods)}</Fact> : null}
      {month.periods.length ? <Fact label="period">{month.periods.map(when).join(', ')}</Fact> : null}
      {month.diary.length ? (
        <Folded
          label="diary"
          glimpse={cut(month.diary[0][1], 70)}
          items={month.diary.map(([day, text], i) => ({ key: `${day}${i}`, when: when(day), text: cut(text, 600) }))}
        />
      ) : null}
      {month.calendar.length ? (
        <Folded
          label="calendar"
          glimpse={cut(month.calendar[0][1], 70)}
          items={month.calendar.map(([day, text], i) => ({ key: `${day}${i}`, when: when(day), text: cut(text, 200) }))}
        />
      ) : null}
      {month.kept.length ? (
        <Folded
          label="kept notes"
          glimpse={cut(month.kept[0][1], 70)}
          items={month.kept.map(([day, text], i) => ({ key: `${day}${i}`, when: when(day), text: cut(text, 300) }))}
        />
      ) : null}
      {captions.length ? (
        <Folded
          label="stories"
          glimpse={cut(captions[0][1], 70)}
          items={captions.map(([day, text], i) => ({ key: `${day}${i}`, when: when(day), text: cut(text, 300) }))}
        />
      ) : month.stories.length ? (
        <Fact label="stories">{String(month.stories.length)}</Fact>
      ) : null}
      {month.comments.length ? (
        <Folded
          label="comments"
          glimpse={cut(month.comments[0][2], 70)}
          items={month.comments.map(([day, where, text], i) => ({ key: `${day}${i}`, when: `${when(day)} · ${where}`, text: cut(text, 400) }))}
        />
      ) : null}
      {month.searches.length ? (
        <Folded
          label="searched"
          glimpse={cut(month.searches[0][0], 70)}
          items={month.searches.slice(0, 40).map(([query, n]) => ({ key: query, text: n > 1 ? `${query} (${n})` : query }))}
        />
      ) : null}
      {month.asked.length ? (
        <Folded
          label="asked AI"
          glimpse={cut(month.asked[0][1], 70)}
          items={month.asked.map(([day, title], i) => ({ key: `${day}${i}`, when: when(day), text: title }))}
        />
      ) : null}
      {month.posts.length ? (
        <Folded
          label="posts"
          glimpse={cut(month.posts[0][2], 70)}
          items={month.posts.map(([day, where, text], i) => ({ key: `${day}${i}`, when: `${when(day)} · ${where}`, text: cut(text, 600) }))}
        />
      ) : null}
    </View>
  );
}

/** The few facts a year card shows under its line. */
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
