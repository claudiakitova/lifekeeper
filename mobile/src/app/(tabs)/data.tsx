// My data: what Lifekeeper has read and keeps, adding more, reading the photos again, and starting over.

import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Linking, View } from 'react-native';

import { counted } from '../../core/life.ts';
import { SAMPLE_PERSON } from '../../core/sample.ts';
import { PHONE } from '../../ui/device';
import { Button, Card, Chip, Gap, Label, Screen, T, Title } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';

export default function MyData() {
  const { startAgain, source, usesPhotos, startWithSample, startWithPhotos, canReadPhotos, readAgain, life, look, changePrefs } = useLife();
  const sample = source === 'sample';
  const read = life ? counted(new Map([...(life.photos ? [['photos', life.photos] as [string, number]] : []), ...life.read])) : '';
  const skipped = life ? counted(life.skipped) : '';
  return (
    <Screen tab>
      <Title title="My data" />

      <Card>
        <Label>{sample ? `What Lifekeeper read for ${SAMPLE_PERSON.split(' ')[0]}` : 'What Lifekeeper has read'}</Label>
        <T kind="small">{read ? `${read}.` : 'Nothing yet.'}</T>
        {skipped ? (
          <T kind="small" soft>
            Not read: {skipped}.
          </T>
        ) : null}
        <Button title="Add chats, posts and music" onPress={() => router.push('/more')} />
        {!sample && usesPhotos ? <Button title="Read my photos again" kind="plain" onPress={readAgain} /> : null}
      </Card>

      <Card>
        <Label>Dark mode</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip title={`Same as ${PHONE}`} on={look === 'phone'} onPress={() => changePrefs({ look: 'phone' })} />
          <Chip title="On" on={look === 'dark'} onPress={() => changePrefs({ look: 'dark' })} />
          <Chip title="Off" on={look === 'light'} onPress={() => changePrefs({ look: 'light' })} />
        </View>
      </Card>

      <Card>
        <Label>Kept on this phone</Label>
        <T kind="small">
          Lifekeeper keeps the day and place of each photo; the text parts of the downloads you add (chats, posts, lists),
          never their photos or videos; and the notes, homes and plans you write.
        </T>
        <T kind="small">
          It&apos;s all kept in Lifekeeper on this {PHONE}, and goes into your {PHONE}&apos;s own backup like every app&apos;s
          data. Lifekeeper sends nothing anywhere: no account, no ads, no tracking. Your photos are never copied, changed or
          deleted.
        </T>
      </Card>

      <Card>
        <Label>How it works out places</Label>
        <T kind="small">
          A photo&apos;s place is named after the town that best explains it, from a list of every town with more than
          15,000 people. Home is the town you were in across the most months of each year, and days somewhere else become
          trips. If home is wrong, say where you lived under Places, and that wins.
        </T>
        <T kind="tiny" soft>
          Town names from GeoNames (geonames.org), CC BY 4.0.
        </T>
      </Card>

      {sample && canReadPhotos ? <Button title="Start my own life" kind="plain" onPress={startWithPhotos} /> : null}
      {!sample ? (
        <Button title="Look at the made-up life" kind="plain" onPress={() => startWithSample().then(() => router.navigate('/'))} />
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
              { text: 'Forget everything', style: 'destructive', onPress: () => void startAgain() },
            ],
          )
        }
      />
      <Gap size={4} />
      <Button title="Lifekeeper on GitHub" kind="quiet" onPress={() => Linking.openURL('https://github.com/claudiakitova/lifekeeper')} />
      <T kind="tiny" soft>
        Lifekeeper {Constants.expoConfig?.version ?? ''} · Free and open source (MIT)
      </T>
    </Screen>
  );
}
