import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { count, span, thousands, when } from '../core/dates.ts';
import { tripPlaces, type YearView } from '../core/life.ts';
import { lifeSoFar, onThisDay } from '../core/moments.ts';
import { SAMPLE_PERSON } from '../core/sample.ts';
import { choosePhotos } from '../data/photos';
import { Button, Card, Gap, Screen, T, Thumb } from '../ui/kit';
import { PHONE, android } from '../ui/device';
import { useLife } from '../ui/LifeContext';
import { yearFacts } from '../ui/parts';
import { space, useColors } from '../ui/theme';

export default function Home() {
  const { mode } = useLife();
  if (mode === 'loading') return <Loading />;
  if (mode === 'welcome') return <Welcome />;
  if (mode === 'reading') return <Reading />;
  return <Timeline />;
}

function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={c.soft} />
    </View>
  );
}

function Welcome() {
  const { startWithPhotos, startWithDownloads, startWithSample, access, problem, canReadPhotos, canAddFiles } = useLife();
  const c = useColors();
  return (
    <Screen>
      <Gap size={24} />
      <T kind="title">Your life, all in one place</T>
      <T soft>
        Your photos, chats, posts and music, put together month by month: where you lived, your trips, the people you
        talked to, the songs of each summer, and the moments you add in your own words.
      </T>
      <Card>
        <T kind="subheading">Nothing leaves this {PHONE}</T>
        <T kind="small" soft>
          No account, no cloud. Lifekeeper reads your photos and the downloads you add, and keeps what it finds on this
          phone. Your photos are never copied, changed or sent anywhere.
        </T>
      </Card>
      <Gap />
      {canReadPhotos && access === 'none' ? (
        <>
          <T kind="small" soft>
            Lifekeeper can&apos;t see your photos. You can allow it in Settings, under{' '}
            {android ? 'Apps → Lifekeeper → Permissions' : 'Lifekeeper → Photos'}.
          </T>
          <Button title="Open Settings" onPress={() => Linking.openSettings()} />
        </>
      ) : (
        <Button title="Start with my photos" onPress={startWithPhotos} disabled={!canReadPhotos} />
      )}
      {!canReadPhotos ? (
        <T kind="small" soft>
          Photos can be read on an iPhone or an Android phone. Here you can look at the made-up life.
        </T>
      ) : null}
      <Button title="Look around a made-up life first" kind="plain" onPress={startWithSample} />
      {canAddFiles ? <Button title="Start with my downloads instead" kind="quiet" onPress={startWithDownloads} /> : null}
      {problem ? (
        <T kind="small" style={{ color: c.bad }}>
          {problem}
        </T>
      ) : null}
    </Screen>
  );
}

function Reading() {
  const { progress } = useLife();
  const c = useColors();
  const total = progress?.total ?? 0;
  const done = Math.min(progress?.done ?? 0, total);
  return (
    <Screen>
      <Gap size={80} />
      <T kind="heading">Reading your photos</T>
      <T soft>
        {total ? `${thousands(done)} of ${thousands(total)}` : 'Starting…'} · Only the day and place of each one.
      </T>
      <View style={[styles.bar, { backgroundColor: c.field }]}>
        <View style={{ width: `${total ? (done / total) * 100 : 3}%`, backgroundColor: c.accent, height: '100%', borderRadius: 4 }} />
      </View>
      <T kind="small" soft>
        A big library can take a minute or two. You can leave the app open and come back.
      </T>
    </Screen>
  );
}

function Timeline() {
  const { life, today, source, access, usesPhotos, startWithPhotos, canReadPhotos, readAgain, importing, photos } = useLife();
  const c = useColors();
  const sofar = useMemo(() => (life ? lifeSoFar(life, photos) : null), [life, photos]);
  const days = useMemo(() => (life ? onThisDay(life, today) : []), [life, today]);
  if (!life) return <Loading />;
  const sample = source === 'sample';
  return (
    <Screen>
      <View style={styles.header}>
        <T kind="title" style={{ flex: 1 }}>
          {sample ? `${SAMPLE_PERSON.split(' ')[0]}'s life` : 'My life'}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="My data: what's kept, read again, start over"
          onPress={() => router.push('/about')}
          hitSlop={8}
          style={({ pressed }) => [styles.mine, { backgroundColor: c.accent, opacity: pressed ? 0.7 : 1 }]}
        >
          <T kind="small" style={{ color: c.onAccent, fontWeight: '600' }}>
            My data
          </T>
        </Pressable>
      </View>

      {sample ? (
        <Card tint="note">
          <T kind="small">
            This is {SAMPLE_PERSON}, a made-up person: her photos, chats, posts and music. Notes you add here are only for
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

      <View style={styles.actions}>
        <Action title="Add a note" detail="a moment, or a plan" onPress={() => router.push('/note')} />
        <Action title="Now" detail="lately, and coming up" onPress={() => router.push('/now')} />
        <Action title="People" detail={life.people.length ? count(life.people.length, 'chat') : 'add your chats'} onPress={() => router.push('/people')} />
        <Action title="Trips" detail={life.trips.length ? count(life.trips.length, 'trip') : 'none yet'} onPress={() => router.push('/trips')} />
        <Action title="Where I lived" detail="homes, by year" onPress={() => router.push('/homes')} />
        <Action title="Add more" detail="chats, posts, music" onPress={() => router.push('/more')} />
      </View>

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
            Add your downloads under Add more, or write a note of your own. Your timeline starts with the first thing
            that has a date.
          </T>
        </Card>
      ) : (
        life.years.map((year) => <YearCard key={year.year} year={year} sample={sample} />)
      )}
      <Gap />
      <T kind="tiny" soft style={{ textAlign: 'center', color: c.soft }}>
        Oldest first, as a story is told.
      </T>
    </Screen>
  );
}

function SoFarCard({ sofar }: { sofar: NonNullable<ReturnType<typeof lifeSoFar>> }) {
  return (
    <Card>
      <T kind="tiny" soft>
        YOUR LIFE SO FAR
      </T>
      <T kind="heading">{sofar.span}</T>
      <T kind="small">{sofar.facts.join(' · ')}</T>
      <View style={{ gap: 4 }}>
        {sofar.firstPhoto ? (
          <T kind="small" soft>
            First photo: {when(sofar.firstPhoto.day)}
            {sofar.firstPhoto.place ? `, ${sofar.firstPhoto.place}` : ''}
          </T>
        ) : null}
        {sofar.longestTrip ? (
          <T kind="small" soft>
            Longest trip: {tripPlaces(sofar.longestTrip)}, {count(sofar.longestTrip.days, 'day')} ({span(sofar.longestTrip.start, sofar.longestTrip.end)})
          </T>
        ) : null}
        {sofar.closest ? (
          <T kind="small" soft>
            Wrote to most: {sofar.closest.name}, {count(sofar.closest.messages, 'message')} since {when(sofar.closest.since)}
          </T>
        ) : null}
        {sofar.favouriteArtist ? (
          <T kind="small" soft>
            Listened to most: {sofar.favouriteArtist.name}
          </T>
        ) : null}
      </View>
    </Card>
  );
}

function OnThisDay({ days, sample }: { days: ReturnType<typeof onThisDay>; sample: boolean }) {
  const { photos } = useLife();
  return (
    <Card tint="note">
      <T kind="tiny" soft>
        ON THIS DAY
      </T>
      {days.slice(0, 4).map((day) => (
        <Pressable key={day.day} accessibilityRole="button" onPress={() => router.push(`/month/${day.day.slice(0, 7)}`)} style={{ gap: 4 }}>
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
                  <Thumb key={id} id={id} size={48} sample={sample} place={photos.get(id)?.place} />
                ))}
              </View>
            ))}
        </Pressable>
      ))}
    </Card>
  );
}

function Action({ title, detail, onPress }: { title: string; detail: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.action, { backgroundColor: c.card, borderColor: c.line, opacity: pressed ? 0.7 : 1 }]}
    >
      <T kind="subheading">{title}</T>
      <T kind="tiny" soft>
        {detail}
      </T>
    </Pressable>
  );
}

function YearCard({ year, sample }: { year: YearView; sample: boolean }) {
  const { photos } = useLife();
  const c = useColors();
  const facts = yearFacts(year);
  const shown = pickAcross(year, 4);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${year.year}. ${year.line} ${facts}`}
      onPress={() => router.push(`/year/${year.year}`)}
      style={({ pressed }) => [styles.year, { backgroundColor: c.card, borderColor: c.line, opacity: pressed ? 0.8 : 1 }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <T kind="heading" style={{ flex: 1 }}>
          {year.year}
        </T>
        <T soft style={{ fontSize: 22 }}>›</T>
      </View>
      {year.line ? <T kind="small">{year.line}</T> : null}
      {year.yearNotes.length ? <T kind="small">{year.yearNotes.map((n) => n.title).join(' · ')}</T> : null}
      {facts ? (
        <T kind="small" soft>
          {facts}
        </T>
      ) : null}
      {shown.length ? (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
          {shown.map((id) => (
            <Thumb key={id} id={id} size={64} sample={sample} place={photos.get(id)?.place} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

/** A few photos spread across the year, not four from January. */
function pickAcross(year: YearView, n: number): string[] {
  const months = year.months.filter((m) => m.photoIds.length);
  if (!months.length) return [];
  const picked: string[] = [];
  for (let i = 0; i < n && i < months.length * 3; i++) {
    const month = months[Math.floor((i * months.length) / n) % months.length];
    const id = month.photoIds[Math.floor(month.photoIds.length / 2)];
    if (!picked.includes(id)) picked.push(id);
  }
  return picked;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mine: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden', marginVertical: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  action: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: space.radius, padding: 14, gap: 2 },
  year: { borderWidth: 1, borderRadius: space.radius, padding: 18, gap: 6 },
});
