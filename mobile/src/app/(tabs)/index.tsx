// My life: the timeline. This day in past years, your life so far, and every year with a cover of its photos.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { count, span, thousands, when } from '../../core/dates.ts';
import { tripPlaces, type YearView } from '../../core/life.ts';
import { lifeSoFar, onThisDay, type Moment } from '../../core/moments.ts';
import { SAMPLE_PERSON } from '../../core/sample.ts';
import { choosePhotos } from '../../data/photos';
import {
  Button,
  Card,
  Heading,
  Icon,
  IconTile,
  Label,
  Pill,
  Screen,
  Segmented,
  T,
  TapCard,
  Thumb,
  Title,
  type IconName,
} from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { Mosaic, pickAcross, YearFacts, yearFacts } from '../../ui/parts';
import { Loading } from '../../ui/start';
import { hue, space, useColors, type Hue } from '../../ui/theme';

export default function MyLife() {
  const { life, today, source, access, usesPhotos, startWithPhotos, canReadPhotos, readAgain, importing, photos, newestFirst, changePrefs } =
    useLife();
  const sofar = useMemo(() => (life ? lifeSoFar(life, photos) : null), [life, photos]);
  const days = useMemo(() => (life ? onThisDay(life, today) : []), [life, today]);
  if (!life) return <Loading />;
  const sample = source === 'sample';
  const years = newestFirst ? [...life.years].reverse() : life.years;
  return (
    <Screen tab>
      <Title
        title={sample ? `${SAMPLE_PERSON.split(' ')[0]}'s life` : 'My life'}
        sub={sofar ? [sofar.span, life.photos ? count(life.photos, 'photo') : ''].filter(Boolean).join(' · ') : undefined}
      >
        <Pill title="Note" icon="plus" label="Add a note: a moment, or a plan" onPress={() => router.push('/note')} />
      </Title>

      {sample ? (
        <Card tint="accent" style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <IconTile name="ai" tint="people" />
          <View style={{ flex: 1, gap: 10 }}>
            <T kind="small">
              This is {SAMPLE_PERSON}, a made-up person. Tap a year, then a month. Notes you add here are only for trying
              things out.
            </T>
            {canReadPhotos ? <Button title="Start my own life" icon="camera" onPress={startWithPhotos} /> : null}
          </View>
        </Card>
      ) : null}
      {!sample && usesPhotos && access === 'limited' ? (
        <Card tint="note">
          <T kind="small">
            Selfkeeper sees only the photos you picked. To see your whole life, allow all photos in Settings, under
            Selfkeeper → Photos.
          </T>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <Button title="Open Settings" kind="plain" onPress={() => Linking.openSettings()} />
            <Button title="Pick photos" kind="plain" onPress={() => choosePhotos().then(readAgain)} />
          </View>
        </Card>
      ) : null}
      {importing ? (
        <Card tint="note">
          <T kind="small">
            Reading {importing.label}
            {importing.total ? ` · ${thousands(importing.done)} of ${thousands(importing.total)} files` : '…'}
          </T>
        </Card>
      ) : null}

      {days.length ? <OnThisDay days={days} sample={sample} today={today} /> : null}
      {sofar ? <SoFarCard sofar={sofar} /> : null}

      {!sample && !usesPhotos && canReadPhotos ? (
        <Card>
          <T kind="subheading">Add your photos</T>
          <T kind="small" soft>
            Photos show where you were each month, your trips and your homes. Selfkeeper reads only their day and place.
          </T>
          <Button title="Use my photos" icon="camera" kind="plain" onPress={startWithPhotos} />
        </Card>
      ) : null}

      {life.years.length === 0 ? (
        <Card>
          <T kind="subheading">Nothing with a date yet</T>
          <T kind="small" soft>
            Add your chats, posts and music, or write a note of your own. Your timeline starts with the first thing that has
            a date.
          </T>
          <Button title="Add chats, posts and music" icon="download" kind="plain" onPress={() => router.push('/more')} />
        </Card>
      ) : (
        <>
          <Heading title="Year by year">
            <Segmented
              value={newestFirst}
              onChange={(value) => changePrefs({ newestFirst: value })}
              options={[
                { title: 'Oldest first', value: false },
                { title: 'Newest first', value: true },
              ]}
            />
          </Heading>
          {years.map((year) => (
            <YearCard key={year.year} year={year} />
          ))}
        </>
      )}
    </Screen>
  );
}

/** A diary line stays folded on the first screen, and opens in its month: personal text waits until it's asked for. */
const shown = (moment: Moment) => (moment.kind === 'diary' ? 'From my diary' : moment.text);

/** This day in other years, as cards to swipe through: a photo from that day, or what happened. */
function OnThisDay({ days, sample, today }: { days: ReturnType<typeof onThisDay>; sample: boolean; today: string }) {
  const { photos } = useLife();
  const c = useColors();
  return (
    <View style={{ gap: 10 }}>
      <Heading title="On this day" detail={when(today).replace(/, \d{4}$/, '')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.gutter }}>
        <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: space.gutter, paddingBottom: 8, paddingTop: 2 }}>
          {days.slice(0, 8).map((day) => {
            const shots = day.moments.find((m) => m.kind === 'photos')?.photoIds ?? [];
            const words = day.moments.filter((m) => m.kind !== 'photos');
            return (
              <Pressable
                key={day.day}
                accessibilityRole="button"
                accessibilityLabel={`${count(day.yearsAgo, 'year')} ago, ${when(day.day)}. ${words.map(shown).join('. ')}`}
                accessibilityHint="Opens that month"
                onPress={() => router.push(`/month/${day.day.slice(0, 7)}`)}
                style={({ pressed }) => [styles.day, { backgroundColor: c.card, boxShadow: c.shadow, opacity: pressed ? 0.85 : 1 }]}
              >
                {shots.length ? (
                  <Thumb id={shots[0]} size={168} height={132} radius={0} sample={sample} place={photos.get(shots[0])?.place} />
                ) : (
                  <View style={[styles.dayBlank, { backgroundColor: c.note }]}>
                    <Icon name={iconFor(words[0]?.kind)} size={30} color={hue[tintFor(words[0]?.kind)]} />
                  </View>
                )}
                <View style={{ padding: 12, gap: 2 }}>
                  <T kind="subheading">{count(day.yearsAgo, 'year')} ago</T>
                  <T kind="tiny" soft lines={2}>
                    {words.length ? shown(words[0]) : `${count(shots.length, 'photo')} · ${day.day.slice(0, 4)}`}
                  </T>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

function iconFor(kind?: string): IconName {
  const icons: Record<string, IconName> = { trip: 'trip', note: 'note', first: 'message', post: 'post', book: 'book', calendar: 'calendar', diary: 'diary' };
  return icons[kind ?? ''] ?? 'past';
}

function tintFor(kind?: string): Hue {
  const tints: Record<string, Hue> = { trip: 'trip', note: 'note', first: 'people', post: 'post', book: 'book', calendar: 'calendar', diary: 'note' };
  return tints[kind ?? ''] ?? 'plain';
}

const STAT: Record<string, [IconName, Hue]> = {
  photo: ['photo', 'photo'],
  person: ['people', 'people'],
  people: ['people', 'people'],
  message: ['message', 'people'],
  trip: ['trip', 'trip'],
  countr: ['globe', 'place'],
  home: ['home', 'home'],
  post: ['post', 'post'],
  note: ['note', 'note'],
};

function SoFarCard({ sofar }: { sofar: NonNullable<ReturnType<typeof lifeSoFar>> }) {
  const c = useColors();
  // "4,514 messages" → a big number with its word under it and an icon in its color.
  const stats = sofar.facts.slice(0, 6).map((fact) => {
    const cut = fact.indexOf(' ');
    const what = fact.slice(cut + 1);
    const key = Object.keys(STAT).find((k) => what.startsWith(k)) ?? 'note';
    return { n: fact.slice(0, cut), what, icon: STAT[key][0], tint: STAT[key][1] };
  });
  // every number the same size, small enough for the longest one ("245,512" doesn't fit at full size)
  const longest = Math.max(0, ...stats.map((stat) => stat.n.length));
  const fit = longest >= 8 ? { fontSize: 17 } : longest === 7 ? { fontSize: 20 } : undefined;
  const highlights: { icon: IconName; tint: Hue; label: string; text: string }[] = [];
  if (sofar.firstPhoto) {
    const place = sofar.firstPhoto.place ? `, ${sofar.firstPhoto.place}` : '';
    highlights.push({ icon: 'camera', tint: 'photo', label: 'First photo', text: `${when(sofar.firstPhoto.day)}${place}` });
  }
  if (sofar.longestTrip) {
    const t = sofar.longestTrip;
    highlights.push({ icon: 'trip', tint: 'trip', label: 'Longest trip', text: `${tripPlaces(t)}, ${count(t.days, 'day')} (${span(t.start, t.end)})` });
  }
  if (sofar.closest) {
    highlights.push({
      icon: 'message',
      tint: 'people',
      label: 'Wrote most to',
      text: `${sofar.closest.name}, ${count(sofar.closest.messages, 'message')} since ${when(sofar.closest.since)}`,
    });
  }
  if (sofar.favouriteArtist) highlights.push({ icon: 'music', tint: 'music', label: 'Listened to most', text: sofar.favouriteArtist.name });
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <Label color={c.accent}>My life so far</Label>
        <T kind="display">{sofar.span}</T>
      </View>
      <View style={styles.stats}>
        {stats.map((stat) => (
          <View key={stat.what} style={[styles.stat, { backgroundColor: c.bg }]}>
            <Icon name={stat.icon} size={15} color={hue[stat.tint]} />
            <T kind="number" lines={1} style={fit}>
              {stat.n}
            </T>
            <T kind="tiny" soft lines={2}>
              {stat.what}
            </T>
          </View>
        ))}
      </View>
      <View style={{ gap: 12 }}>
        {highlights.map((h) => (
          <View key={h.label} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <IconTile name={h.icon} tint={h.tint} size={34} />
            <View style={{ flex: 1 }}>
              <T kind="tiny" soft>
                {h.label}
              </T>
              <T kind="small">{h.text}</T>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

function YearCard({ year }: { year: YearView }) {
  const cover = pickAcross(year, 3);
  return (
    <TapCard
      label={`${year.year}. ${year.line} ${yearFacts(year)}`}
      onPress={() => router.push(`/year/${year.year}`)}
      style={{ padding: 0, gap: 0, overflow: 'hidden' }}
    >
      <Mosaic ids={cover} height={cover.length > 1 ? 178 : 150} />
      <View style={{ padding: 16, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T kind="display" style={{ flex: 1 }}>
            {year.year}
          </T>
          {year.home ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon name="home" size={13} color={hue.home} />
              <T kind="small" soft lines={1}>
                {year.home}
              </T>
            </View>
          ) : null}
        </View>
        {year.yearNotes.length ? <T kind="small" style={{ fontWeight: '600' }}>{year.yearNotes.map((n) => n.title).join(' · ')}</T> : null}
        {year.line ? (
          // the whole line: a card that stops mid-name ("Tame...") is harder to read than one a line taller
          <T kind="small" soft>
            {year.line}
          </T>
        ) : null}
        <YearFacts year={year} />
      </View>
    </TapCard>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexBasis: '30%', flexGrow: 1, borderRadius: 14, borderCurve: 'continuous', paddingVertical: 11, paddingHorizontal: 12, gap: 3 },
  day: { width: 168, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden' },
  dayBlank: { width: 168, height: 132, alignItems: 'center', justifyContent: 'center' },
});
