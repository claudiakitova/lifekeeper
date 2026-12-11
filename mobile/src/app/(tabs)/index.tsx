// My life: the timeline. Your life so far, this day in past years, and every year with a few of its photos.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { count, span, thousands, when } from '../../core/dates.ts';
import { tripPlaces, type YearView } from '../../core/life.ts';
import { lifeSoFar, onThisDay } from '../../core/moments.ts';
import { SAMPLE_PERSON } from '../../core/sample.ts';
import { choosePhotos } from '../../data/photos';
import { Button, Card, Chip, Gap, Label, Pill, Screen, T, Thumb, Title } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { Fact, pickAcross, Strip, yearFacts } from '../../ui/parts';
import { Loading } from '../../ui/start';
import { space, useColors } from '../../ui/theme';

export default function MyLife() {
  const { life, today, source, access, usesPhotos, startWithPhotos, canReadPhotos, readAgain, importing, photos, newestFirst, changePrefs } =
    useLife();
  const sofar = useMemo(() => (life ? lifeSoFar(life, photos) : null), [life, photos]);
  const days = useMemo(() => (life ? onThisDay(life, today) : []), [life, today]);
  if (!life) return <Loading />;
  const sample = source === 'sample';
  return (
    <Screen tab>
      <Title title={sample ? `${SAMPLE_PERSON.split(' ')[0]}'s life` : 'My life'}>
        <Pill title="Add a note" label="Add a note: a moment, or a plan" onPress={() => router.push('/note')} />
      </Title>

      {sample ? (
        <Card tint="note">
          <T kind="small">
            This is {SAMPLE_PERSON}, a made-up person. Look around: tap a year, then a month. Notes you add here are only for
            trying things out.
          </T>
          {canReadPhotos ? <Button title="Start my own life" onPress={startWithPhotos} /> : null}
        </Card>
      ) : null}
      {!sample && usesPhotos && access === 'limited' ? (
        <Card tint="note">
          <T kind="small">
            Lifekeeper sees only the photos you picked. To see your whole life, allow all photos in Settings, under
            Lifekeeper → Photos.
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

      {sofar ? <SoFarCard sofar={sofar} /> : null}
      {days.length ? <OnThisDay days={days} sample={sample} /> : null}

      {!sample && !usesPhotos && canReadPhotos ? (
        <Card>
          <T kind="subheading">Add your photos</T>
          <T kind="small" soft>
            Photos show where you were each month, your trips and your homes. Lifekeeper reads only their day and place.
          </T>
          <Button title="Use my photos" kind="plain" onPress={startWithPhotos} />
        </Card>
      ) : null}

      {life.years.length === 0 ? (
        <Card>
          <T kind="subheading">Nothing with a date yet</T>
          <T kind="small" soft>
            Add your chats, posts and music under My data, or write a note of your own. Your timeline starts with the first
            thing that has a date.
          </T>
          <Button title="Add chats, posts and music" kind="plain" onPress={() => router.push('/more')} />
        </Card>
      ) : (
        <>
          <Gap size={4} />
          <View style={styles.order}>
            <View style={{ flex: 1 }}>
              <Label>Year by year</Label>
            </View>
            <Chip title="Newest first" on={newestFirst} onPress={() => changePrefs({ newestFirst: true })} />
            <Chip title="Oldest first" on={!newestFirst} onPress={() => changePrefs({ newestFirst: false })} />
          </View>
          {(newestFirst ? [...life.years].reverse() : life.years).map((year) => (
            <YearCard key={year.year} year={year} />
          ))}
        </>
      )}
    </Screen>
  );
}

function SoFarCard({ sofar }: { sofar: NonNullable<ReturnType<typeof lifeSoFar>> }) {
  const c = useColors();
  // "4,514 messages" → a big number with its word under it; the longer ones ("6 people you wrote to") keep their words.
  const stats = sofar.facts.slice(0, 6).map((fact) => {
    const cut = fact.indexOf(' ');
    return { n: fact.slice(0, cut), what: fact.slice(cut + 1) };
  });
  return (
    <Card>
      <Label>My life so far</Label>
      <T kind="heading">{sofar.span}</T>
      <View style={styles.stats}>
        {stats.map((stat) => (
          <View key={stat.what} style={[styles.stat, { backgroundColor: c.field }]}>
            <T kind="subheading" lines={1}>
              {stat.n}
            </T>
            <T kind="tiny" soft lines={2}>
              {stat.what}
            </T>
          </View>
        ))}
      </View>
      <View style={{ gap: 6 }}>
        {sofar.firstPhoto ? (
          <Fact label="first photo" width={104}>
            {when(sofar.firstPhoto.day)}
            {sofar.firstPhoto.place ? `, ${sofar.firstPhoto.place}` : ''}
          </Fact>
        ) : null}
        {sofar.longestTrip ? (
          <Fact label="longest trip" width={104}>
            {tripPlaces(sofar.longestTrip)}, {count(sofar.longestTrip.days, 'day')}
            <T kind="small" soft>{` (${span(sofar.longestTrip.start, sofar.longestTrip.end)})`}</T>
          </Fact>
        ) : null}
        {sofar.closest ? (
          <Fact label="wrote most to" width={104}>
            {sofar.closest.name}
            <T kind="small" soft>{`, ${count(sofar.closest.messages, 'message')} since ${when(sofar.closest.since)}`}</T>
          </Fact>
        ) : null}
        {sofar.favouriteArtist ? <Fact label="listened most" width={104}>{sofar.favouriteArtist.name}</Fact> : null}
      </View>
    </Card>
  );
}

function OnThisDay({ days, sample }: { days: ReturnType<typeof onThisDay>; sample: boolean }) {
  const { photos } = useLife();
  return (
    <Card tint="note">
      <Label>On this day</Label>
      {days.slice(0, 4).map((day) => (
        <Pressable
          key={day.day}
          accessibilityRole="button"
          accessibilityHint="Opens that month"
          onPress={() => router.push(`/month/${day.day.slice(0, 7)}`)}
          style={({ pressed }) => ({ gap: 4, opacity: pressed ? 0.7 : 1 })}
        >
          <T kind="subheading">
            {count(day.yearsAgo, 'year')} ago
            <T kind="small" soft>{`  ${when(day.day)}`}</T>
          </T>
          {day.moments
            .filter((m) => m.kind !== 'photos')
            .slice(0, 3)
            .map((m, i) => (
              <T kind="small" key={i} lines={2}>
                {m.text}
              </T>
            ))}
          {day.moments
            .filter((m) => m.kind === 'photos')
            .map((m) => (
              <View key="photos" style={{ flexDirection: 'row', gap: 6 }}>
                {(m.photoIds ?? []).slice(0, 5).map((id) => (
                  <Thumb key={id} id={id} size={52} sample={sample} place={photos.get(id)?.place} />
                ))}
              </View>
            ))}
        </Pressable>
      ))}
    </Card>
  );
}

function YearCard({ year }: { year: YearView }) {
  const c = useColors();
  const facts = yearFacts(year);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${year.year}. ${year.line} ${facts}`}
      onPress={() => router.push(`/year/${year.year}`)}
      style={({ pressed }) => [styles.year, { backgroundColor: c.card, borderColor: c.line, opacity: pressed ? 0.8 : 1 }]}
    >
      <Strip ids={pickAcross(year, 4)} />
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <T kind="heading" style={{ flex: 1 }}>
          {year.year}
        </T>
        {year.home ? (
          <T kind="small" soft lines={1}>
            {year.home}
          </T>
        ) : null}
        <T soft style={{ fontSize: 22 }}>›</T>
      </View>
      {year.yearNotes.length ? <T kind="small">{year.yearNotes.map((n) => n.title).join(' · ')}</T> : null}
      {year.line ? (
        <T kind="small" lines={3}>
          {year.line}
        </T>
      ) : null}
      {facts ? (
        <T kind="tiny" soft>
          {facts}
        </T>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  order: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexBasis: '30%', flexGrow: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 1 },
  year: { borderWidth: 1, borderRadius: space.radius, padding: 18, gap: 8 },
});
