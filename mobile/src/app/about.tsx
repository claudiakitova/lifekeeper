import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Linking } from 'react-native';

import { counted } from '../core/life.ts';
import { Button, Card, Screen, T } from '../ui/kit';
import { PHONE } from '../ui/device';
import { useLife } from '../ui/LifeContext';

export default function MyData() {
  const { startAgain, source, usesPhotos, startWithSample, readAgain, life } = useLife();
  const read = life ? counted(new Map([...(life.photos ? [['photos', life.photos] as [string, number]] : []), ...life.read])) : '';
  const skipped = life ? counted(life.skipped) : '';
  return (
    <Screen padTop={false}>
      <Card>
        <T kind="subheading">What Lifekeeper keeps</T>
        <T kind="small">
          The day and place of each photo; the text parts of the downloads you add (chats, posts, lists), never their
          photos or videos; and the notes, homes and plans you write.
        </T>
        <T kind="small">
          It&apos;s all kept in Lifekeeper on this {PHONE}, and goes into your {PHONE}&apos;s own backup like every app&apos;s
          data. Lifekeeper sends nothing anywhere: no account, no ads, no tracking.
        </T>
        <T kind="small">Your photos are never copied, changed or deleted. Lifekeeper only reads them.</T>
      </Card>
      {read ? (
        <Card>
          <T kind="subheading">What it has read</T>
          <T kind="small">{read}.</T>
          {skipped ? (
            <T kind="small" soft>
              Not read: {skipped}.
            </T>
          ) : null}
        </Card>
      ) : null}
      <Card>
        <T kind="subheading">How it works out places</T>
        <T kind="small">
          A photo&apos;s place is named after the town that best explains it, from a list of every town with more than
          15,000 people. Home is the town you were in across the most months of each year, and days somewhere else become
          trips. If home is wrong, say where you lived, and that wins.
        </T>
        <T kind="small" soft>
          Town names from GeoNames (geonames.org), CC BY 4.0.
        </T>
      </Card>
      {source === 'mine' && usesPhotos ? (
        <Button title="Read my photos again" kind="plain" onPress={() => readAgain().then(() => router.back())} />
      ) : null}
      {source === 'mine' ? (
        <Button title="Look at the made-up life" kind="plain" onPress={() => startWithSample().then(() => router.back())} />
      ) : null}
      <Button
        title="Start again"
        kind="plain"
        onPress={() =>
          Alert.alert(
            'Start again?',
            'Lifekeeper forgets everything it kept: what it read from your photos and downloads, your notes, homes and plans. Your photos and files stay as they are.',
            [
              { text: 'Keep everything', style: 'cancel' },
              { text: 'Forget everything', style: 'destructive', onPress: () => startAgain().then(() => router.dismissAll()) },
            ],
          )
        }
      />
      <Button title="Lifekeeper on GitHub" kind="quiet" onPress={() => Linking.openURL('https://github.com/claudiakitova/lifekeeper')} />
      <T kind="tiny" soft>
        Lifekeeper {Constants.expoConfig?.version ?? ''} · Free and open source (MIT)
      </T>
    </Screen>
  );
}
