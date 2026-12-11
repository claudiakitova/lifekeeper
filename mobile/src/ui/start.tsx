// Before the tabs: the first screen, reading the photos, and the moment while the phone's copy loads.

import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { thousands } from '../core/dates.ts';
import { PHONE, android } from './device';
import { Button, Card, Gap, Screen, T } from './kit';
import { useLife } from './LifeContext';
import { placeColor, useColors } from './theme';

export function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={c.soft} />
    </View>
  );
}

/** What a year looks like in Lifekeeper, drawn with quiet tiles: shows what you get before you start. */
function Preview() {
  const c = useColors();
  const tiles: [string, number][] = [
    ['Berlin', 0],
    ['Lisbon', 0.05],
    ['Berlin', -0.08],
    ['Kraków', 0],
  ];
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {tiles.map(([place, shade], i) => (
          <View key={i} style={[styles.tile, { backgroundColor: placeColor(place, shade) }]} />
        ))}
      </View>
      <T kind="heading">2019</T>
      <T kind="small">Mostly in Berlin and Lisbon. Talked most with Anna and Mom. Listened most to Radiohead.</T>
      <T kind="tiny" style={{ color: c.soft }}>
        340 photos · 3,512 messages · 2 trips
      </T>
    </Card>
  );
}

export function Welcome() {
  const { startWithPhotos, startWithDownloads, startWithSample, access, problem, canReadPhotos, canAddFiles } = useLife();
  const c = useColors();
  return (
    <Screen>
      <Gap size={8} />
      <Preview />
      <Gap size={4} />
      <T kind="title">Lifekeeper</T>
      <T soft>
        Lifekeeper puts your photos, chats and music together month by month: where you lived, your trips, who you
        talked to and what you listened to. Start with your photos and add the rest later.
      </T>
      <Card>
        <T kind="subheading">Nothing leaves this {PHONE}</T>
        <T kind="small" soft>
          No account, no cloud. Lifekeeper reads the day and place of each photo and keeps what it finds on this phone.
          Your photos are never copied, changed or sent anywhere.
        </T>
      </Card>
      <Gap size={4} />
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

export function Reading() {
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

const styles = StyleSheet.create({
  tile: { flex: 1, aspectRatio: 1, borderRadius: 8 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden', marginVertical: 8 },
});
