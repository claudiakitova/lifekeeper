// "Open in Lifekeeper" from Send to my phone on a computer: lifekeeper://add?from=<the file's link on the home Wi-Fi>.
// One tap brings everything the computer read straight in, as if picked under Add files.

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { fromComputer } from '../core/link.ts';
import { Button, Card, IconTile, Screen, T } from '../ui/kit';
import { PHONE } from '../ui/device';
import { useLife } from '../ui/LifeContext';
import { useColors } from '../ui/theme';

export default function Add() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const link = fromComputer(typeof from === 'string' ? from : undefined);
  const { source, canAddFiles, downloads, importing, addFromComputer, startWithDownloads } = useLife();
  const c = useColors();
  const [state, setState] = useState<'ready' | 'working' | 'done' | 'failed'>('ready');
  const [problem, setProblem] = useState<string | null>(null);
  const before = downloads.some((d) => d.files.some((f) => f.name.endsWith('.lifekeeper.json')));

  if (!link || !canAddFiles) {
    return (
      <Screen padTop={false}>
        <Card>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <IconTile name="lock" tint="plain" />
            <T kind="subheading" style={{ flex: 1 }}>
              {link ? `Open this link on your ${PHONE}` : 'This link isn’t from your computer'}
            </T>
          </View>
          <T kind="small" soft>
            Lifekeeper takes a file only from Lifekeeper on a computer on your own Wi-Fi. On the computer, make your page, press
            Send to my phone, and scan the code with your {PHONE}&apos;s camera.
          </T>
        </Card>
      </Screen>
    );
  }

  const add = async () => {
    setState('working');
    setProblem(null);
    if (source !== 'mine') await startWithDownloads();
    const said = await addFromComputer(link);
    setProblem(said);
    setState(said ? 'failed' : 'done');
  };

  return (
    <Screen padTop={false}>
      <Card>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <IconTile name="download" tint="post" />
          <T kind="subheading" style={{ flex: 1 }}>
            {state === 'done' ? 'It’s in' : 'Your life from your computer'}
          </T>
        </View>
        {state === 'done' ? (
          <T kind="small" soft>
            Everything Lifekeeper read on your computer is on this {PHONE} now. Next time you add something there, press Send
            to my phone again: the newer file replaces this one.
          </T>
        ) : (
          <>
            <T kind="small" soft>
              Lifekeeper on your computer is sending what it read: chats, posts, music, places and more. It comes over your
              Wi-Fi from {link.host} and stays on this {PHONE}.
            </T>
            {source !== 'mine' ? (
              <T kind="small" soft>
                It becomes your own life here. The made-up life stays under My data.
              </T>
            ) : before ? (
              <T kind="small" soft>
                It replaces the file you added from a computer before.
              </T>
            ) : null}
          </>
        )}
        {state === 'working' ? (
          <T kind="small">{importing ? `Getting ${importing.label}…` : 'Getting it from your computer…'}</T>
        ) : state === 'done' ? (
          <Button title="See my life" onPress={() => router.replace('/')} />
        ) : (
          <Button title={state === 'failed' ? 'Try again' : 'Add it'} icon="download" onPress={add} />
        )}
        {problem ? (
          <T kind="small" style={{ color: c.bad }}>
            {problem}
          </T>
        ) : null}
      </Card>
    </Screen>
  );
}
