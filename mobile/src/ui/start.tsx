// Before the tabs: the first screen, reading the photos, and the moment while the phone's copy loads.

import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { thousands } from '../core/dates.ts';
import { PHONE, android } from './device';
import { Button, Card, Gap, IconTile, Screen, T, Thumb } from './kit';
import { useLife } from './LifeContext';
import { space, useColors } from './theme';

export function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={c.soft} />
    </View>
  );
}

/** Three made-up photos as prints on a table: what Selfkeeper is about, before anything is read. */
function Prints() {
  const c = useColors();
  const prints: [string, string, string, number, number][] = [
    ['welcome-a', 'Lisbon', '', -10, -70],
    ['welcome-b', 'Tokyo', '', 9, 70],
    ['welcome-c', 'Berlin', 'Berlin, 2019', -2, 0],
  ];
  return (
    <View style={styles.prints}>
      {prints.map(([id, place, caption, turn, shift]) => (
        <View
          key={id}
          style={[
            styles.print,
            { backgroundColor: c.card, transform: [{ translateX: shift }, { rotate: `${turn}deg` }], boxShadow: '0px 6px 18px rgba(33, 28, 23, 0.16)' },
          ]}
        >
          <Thumb id={id} size={132} height={132} radius={3} sample place={place} />
          <T kind="tiny" soft style={{ textAlign: 'center', marginTop: 6, minHeight: 18 }}>
            {caption}
          </T>
        </View>
      ))}
    </View>
  );
}

export function Welcome() {
  const { startWithPhotos, startWithDownloads, startWithSample, access, problem, canReadPhotos, canAddFiles } = useLife();
  const c = useColors();
  return (
    <Screen>
      <Prints />
      <View style={{ gap: 8 }}>
        <T kind="title" style={{ fontSize: 40, lineHeight: 46 }}>
          Selfkeeper
        </T>
        <T soft>
          Selfkeeper puts your photos, chats and music together month by month: where you lived, your trips, who you talked
          to and what you listened to. Start with your photos and add the rest later.
        </T>
      </View>
      <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <IconTile name="lock" tint="book" />
        <View style={{ flex: 1, gap: 2 }}>
          <T kind="subheading">Nothing leaves this {PHONE}</T>
          <T kind="small" soft>
            No account, no cloud. Selfkeeper reads the day and place of each photo and keeps what it finds on this phone.
            Your photos are never copied, changed or sent anywhere.
          </T>
        </View>
      </Card>
      <Gap size={2} />
      {canReadPhotos && access === 'none' ? (
        <>
          <T kind="small" soft>
            Selfkeeper can&apos;t see your photos. You can allow it in Settings, under{' '}
            {android ? 'Apps → Selfkeeper → Permissions' : 'Selfkeeper → Photos'}.
          </T>
          <Button title="Open Settings" onPress={() => Linking.openSettings()} />
        </>
      ) : (
        <Button title="Start with my photos" icon="camera" onPress={startWithPhotos} disabled={!canReadPhotos} />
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
      <Gap size={60} />
      <Prints />
      <T kind="display">Reading your photos</T>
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
  prints: { height: 230, alignItems: 'center', justifyContent: 'center', marginTop: space.gap, marginBottom: 6 },
  print: { position: 'absolute', padding: 8, paddingBottom: 8, borderRadius: 4 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden', marginVertical: 8 },
});
