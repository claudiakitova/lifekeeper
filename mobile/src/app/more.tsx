// Add chats, posts and music: the services that hold the rest of your life. Plain steps and a button to where they
// start (the service's page in the browser, or the WhatsApp or Google Maps app), then "Add files" to bring the
// download in. Lifekeeper reads it on the phone and keeps only the text parts.

import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { count, localDay, thousands, when } from '../core/dates.ts';
import { countList } from '../core/life.ts';
import { SOURCES, type Opener, type Source } from '../core/sources.ts';
import { Button, Card, Chip, Counts, Icon, IconTile, Screen, T, type IconName } from '../ui/kit';
import { PHONE, android } from '../ui/device';
import { useLife } from '../ui/LifeContext';
import { hue, useColors, type Hue } from '../ui/theme';

export default function More() {
  const { checklist, life, source, canAddFiles, addDownloads, importing, downloads, removeDownload, startWithDownloads } = useLife();
  const c = useColors();
  const [message, setMessage] = useState<string | null>(null);
  const [showSkipped, setShowSkipped] = useState(false);
  const sample = source === 'sample';
  const onTimeline = (s: Source) => s.reads.some((key) => (life?.read.get(key) ?? 0) > 0);
  const skipped = SOURCES.filter((s) => checklist[s.id]?.status === 'skip' && !onTimeline(s));
  const shown = SOURCES.filter((s) => !skipped.includes(s));
  const groups: [string, Source[]][] = [
    ['Quick ones', shown.filter((s) => !s.slow && !s.computer)],
    ['These take days', shown.filter((s) => s.slow)],
    ['On a computer', shown.filter((s) => s.computer)],
  ];
  const add = async () => {
    setMessage(null);
    setMessage(await addDownloads());
  };
  return (
    <Screen padTop={false}>
      <T soft>
        Your chats, posts and music are held by the services you use, and each one lets you download a copy. Ask for
        yours, then add the file here. Lifekeeper reads it on this {PHONE}.
      </T>

      <Card>
        <T kind="subheading">Add your downloads</T>
        {sample ? (
          <>
            <T kind="small" soft>
              This is the made-up life. Start your own to add your downloads: Mira stays here to look at, under My data.
            </T>
            {/* the one button that works here, so it's the one that stands out */}
            {canAddFiles ? <Button title="Start my own life" onPress={startWithDownloads} /> : null}
          </>
        ) : (
          <T kind="small" soft>
            Pick the files from {android ? 'your Downloads or Google Drive' : 'Files or iCloud Drive'}: zips as they came, a WhatsApp chat, Telegram&apos;s result.json. You
            can pick several at once. Lifekeeper keeps only the text parts, never the photos or videos inside.
          </T>
        )}
        {importing ? (
          <T kind="small">
            Reading {importing.label}
            {importing.total ? ` · ${thousands(importing.done)} of ${thousands(importing.total)} files` : '…'}
          </T>
        ) : sample ? null : (
          <Button title="Add files" onPress={add} disabled={!canAddFiles} />
        )}
        {message ? <T kind="small" style={{ color: c.bad }}>{message}</T> : null}
        {life && life.read.size ? (
          <>
            <T kind="small" soft>
              Read so far
            </T>
            <Counts items={countList(life.read)} />
          </>
        ) : null}
      </Card>

      {downloads.length && !sample ? (
        <Card>
          <T kind="subheading">My downloads</T>
          {downloads.map((d) => (
            <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T kind="small" lines={1}>
                  {d.label}
                </T>
                <T kind="tiny" soft>
                  added {when(d.added)} · {count(d.files.length, 'file')} kept
                </T>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${d.label}`}
                hitSlop={10}
                onPress={() =>
                  Alert.alert(`Remove ${d.label}?`, 'What it added leaves your timeline. The file in Files stays where it is.', [
                    { text: 'Keep it', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => removeDownload(d.id) },
                  ])
                }
              >
                <T kind="small" soft style={{ textDecorationLine: 'underline' }}>
                  remove
                </T>
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      {!sample ? <MyName /> : null}

      {groups.map(([title, list]) =>
        list.length ? (
          <View key={title} style={{ gap: 12 }}>
            <T kind="heading" style={{ marginTop: 8 }}>
              {title}
            </T>
            {list.map((s) => (
              <SourceCard key={s.id} source={s} read={onTimeline(s)} add={sample || !canAddFiles ? undefined : add} />
            ))}
          </View>
        ) : null,
      )}
      {skipped.length ? (
        <Pressable accessibilityRole="button" onPress={() => setShowSkipped(!showSkipped)}>
          <T kind="small" soft style={{ textDecorationLine: 'underline' }}>
            {showSkipped ? 'Hide' : 'Show'} the ones I don&apos;t use ({skipped.length})
          </T>
        </Pressable>
      ) : null}
      {showSkipped && skipped.map((s) => <SourceCard key={s.id} source={s} read={false} />)}
    </Screen>
  );
}

function MyName() {
  const { me, setMe } = useLife();
  const c = useColors();
  const [value, setValue] = useState(me.join(', '));
  const changed = value.split(',').map((n) => n.trim()).filter(Boolean).join(', ') !== me.join(', ');
  return (
    <Card>
      <T kind="subheading">My name in chats</T>
      <T kind="small" soft>
        Lifekeeper usually works out which messages are yours. If it gets it wrong, write your name as it appears in your
        chats. Several spellings can go with commas between them.
      </T>
      <TextInput
        style={[styles.field, { backgroundColor: c.field, color: c.ink }]}
        value={value}
        onChangeText={setValue}
        placeholder="Your name (you can leave it empty)"
        placeholderTextColor={c.soft}
        autoCapitalize="words"
        accessibilityLabel="My name in chats"
      />
      {changed ? <Button title="Save and read again" kind="plain" onPress={() => setMe(value.split(','))} /> : null}
    </Card>
  );
}

/** Each service's icon and color on its card. */
const LOOK: Record<string, [IconName, Hue]> = {
  google: ['globe', 'place'],
  instagram: ['camera', 'mood'],
  facebook: ['post', 'post'],
  spotify: ['music', 'book'],
  netflix: ['watch', 'watch'],
  linkedin: ['work', 'work'],
  x: ['post', 'plain'],
  whatsapp: ['message', 'book'],
  timeline: ['map', 'place'],
  chatgpt: ['ai', 'time'],
  goodreads: ['book', 'trip'],
  telegram: ['message', 'post'],
};

/** Where the steps start: the app or settings screen the button names, if the phone has it, else the page. */
async function openIt(opener: Opener) {
  try {
    if (android && opener.settings) return await Linking.sendIntent(opener.settings);
    if (opener.app) return await Linking.openURL(opener.app);
  } catch {
    // the app isn't on this phone: the page has the same steps
  }
  try {
    await Linking.openURL(opener.url);
  } catch {
    // no browser to open it in: nothing more to try
  }
}

function SourceCard({ source, read, add }: { source: Source; read: boolean; add?: () => void }) {
  const { checklist, mark } = useLife();
  const [open, setOpen] = useState(false);
  const state = checklist[source.id];
  const today = () => localDay(Date.now()); // read when a chip is pressed, not while drawing
  const status = read
    ? 'On your timeline'
    : state?.status === 'asked'
      ? `Asked for on ${when(state.on)}`
      : state?.status === 'have'
        ? 'Downloaded: add it above'
        : state?.status === 'skip'
          ? "I don't use it"
          : source.wait;
  const opener = android && source.androidOpen ? source.androidOpen : source.open;
  const [icon, tint] = LOOK[source.id] ?? (['download', 'plain'] as [IconName, Hue]);
  const tone: Hue | null = read ? 'book' : state?.status === 'asked' ? 'trip' : state?.status === 'have' ? 'place' : null;
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}
      >
        <IconTile name={icon} tint={tint} size={36} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T kind="subheading" style={{ flex: 1 }}>
              {source.name}
            </T>
            <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
              <Icon name="chevron" size={13} color={hue.plain} />
            </View>
          </View>
          <T kind="small">{source.gives}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {tone ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: hue[tone] }} /> : null}
            <T kind="tiny" style={tone ? { color: hue[tone], fontWeight: '700' } : undefined} soft={!tone}>
              {status}
            </T>
          </View>
        </View>
      </Pressable>
      {open ? (
        <View style={{ gap: 10 }}>
          {(android && source.android ? source.android : source.steps).map((step, i) => (
            <View key={step} style={{ flexDirection: 'row', gap: 8 }}>
              <T kind="small" soft style={{ width: 18 }}>
                {i + 1}.
              </T>
              <T kind="small" style={{ flex: 1 }}>
                {step}
              </T>
            </View>
          ))}
          {opener ? <Button title={opener.title} kind={add ? 'plain' : 'primary'} onPress={() => openIt(opener)} /> : null}
          {add ? <Button title="Add the file" onPress={add} /> : null}
          {!read ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {!source.computer && !source.now ? (
                <Chip
                  title="I asked for it"
                  on={state?.status === 'asked'}
                  onPress={() => mark(source.id, state?.status === 'asked' ? null : { status: 'asked', on: today() })}
                />
              ) : null}
              <Chip
                title="I don't use it"
                on={state?.status === 'skip'}
                onPress={() => mark(source.id, state?.status === 'skip' ? null : { status: 'skip', on: today() })}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  field: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 17 },
});
