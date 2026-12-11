// My data: what Lifekeeper has read and keeps, adding more, dark mode, reading the photos again, and starting over.

import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';

import { counted } from '../../core/life.ts';
import { SAMPLE_PERSON } from '../../core/sample.ts';
import { PHONE } from '../../ui/device';
import { Button, Card, Group, IconTile, Label, Row, Screen, Segmented, T, Title } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { useColors } from '../../ui/theme';

export default function MyData() {
  const { startAgain, source, usesPhotos, startWithSample, startWithPhotos, canReadPhotos, readAgain, life, look, changePrefs } = useLife();
  const c = useColors();
  const [open, setOpen] = useState<'kept' | 'places' | null>(null);
  const sample = source === 'sample';
  const read = life ? counted(new Map([...(life.photos ? [['photos', life.photos] as [string, number]] : []), ...life.read])) : '';
  const skipped = life ? counted(life.skipped) : '';
  return (
    <Screen tab>
      <Title title="My data" sub="What Lifekeeper has read, and what it keeps on this phone." />

      <Card>
        <Label color={c.accent}>{sample ? `What Lifekeeper read for ${SAMPLE_PERSON.split(' ')[0]}` : 'What Lifekeeper has read'}</Label>
        {read ? (
          // one count a line, in two columns: easier to take in than one long sentence
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 }}>
            {read.split(', ').map((item) => (
              <T key={item} kind="small" style={{ width: '50%', paddingRight: 8 }}>
                {item}
              </T>
            ))}
          </View>
        ) : (
          <T kind="small">Nothing yet.</T>
        )}
        {skipped ? (
          <T kind="tiny" soft>
            Not read: {skipped}.
          </T>
        ) : null}
        <Button title="Add chats, posts and music" icon="download" onPress={() => router.push('/more')} />
      </Card>

      <Group>
        {!sample && usesPhotos ? <Row icon="refresh" tint="photo" title="Read my photos again" onPress={readAgain} /> : null}
        <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <IconTile name="moon" tint="time" />
            <T style={{ flex: 1 }}>Dark mode</T>
          </View>
          <Segmented
            value={look}
            onChange={(value) => changePrefs({ look: value })}
            options={[
              { title: `Same as ${PHONE}`, value: 'phone' },
              { title: 'On', value: 'dark' },
              { title: 'Off', value: 'light' },
            ]}
          />
        </View>
      </Group>

      <Group>
        <Row
          icon="lock"
          tint="book"
          title="Kept on this phone"
          detail="No account, no ads, no tracking"
          onPress={() => setOpen(open === 'kept' ? null : 'kept')}
          last={open !== 'kept'}
        />
        {open === 'kept' ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 8 }}>
            <T kind="small">
              Lifekeeper keeps the day and place of each photo; the text parts of the downloads you add (chats, posts, lists),
              never their photos or videos; and the notes, homes and plans you write.
            </T>
            <T kind="small">
              It&apos;s all kept in Lifekeeper on this {PHONE}, and goes into your {PHONE}&apos;s own backup like every app&apos;s
              data. Lifekeeper sends nothing anywhere. Your photos are never copied, changed or deleted.
            </T>
          </View>
        ) : null}
        <Row
          icon="map"
          tint="place"
          title="How it works out places"
          onPress={() => setOpen(open === 'places' ? null : 'places')}
          last
        />
        {open === 'places' ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 8 }}>
            <T kind="small">
              A photo&apos;s place is named after the town that best explains it, from a list of every town with more than
              15,000 people. Home is the town your photos keep coming back to, month after month. A new town becomes home after
              about three months there; shorter stays somewhere else are trips. Towns within 30 km of home count as home, so
              a day in the next town isn&apos;t a trip. If home is wrong, say where you lived under Places, and that wins.
            </T>
            <T kind="tiny" soft>
              Town names from GeoNames (geonames.org), CC BY 4.0.
            </T>
          </View>
        ) : null}
      </Group>

      <Group>
        {sample && canReadPhotos ? <Row icon="camera" tint="photo" title="Start my own life" onPress={startWithPhotos} /> : null}
        {!sample ? (
          <Row icon="ai" tint="music" title="Look at the made-up life" onPress={() => startWithSample().then(() => router.navigate('/'))} />
        ) : null}
        <Row
          icon="restart"
          tint="calendar"
          title="Start again"
          danger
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
        <Row icon="code" tint="plain" title="Lifekeeper on GitHub" onPress={() => Linking.openURL('https://github.com/claudiakitova/lifekeeper')} last />
      </Group>
      <T kind="tiny" soft style={{ textAlign: 'center' }}>
        Lifekeeper {Constants.expoConfig?.version ?? ''} · Free and open source (MIT)
      </T>
    </Screen>
  );
}
