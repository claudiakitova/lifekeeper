// Now: what has changed lately, what's coming up in the next weeks, and the plans you've written down.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { count, monthTitle, when } from '../core/dates.ts';
import { comingUp, inWords, lately, plans } from '../core/moments.ts';
import { Button, Card, Screen, T } from '../ui/kit';
import { useLife } from '../ui/LifeContext';
import { NoteLine } from '../ui/parts';

export default function Now() {
  const { life, today } = useLife();
  const recent = useMemo(() => (life ? lately(life, today) : null), [life, today]);
  const soon = useMemo(() => (life ? comingUp(life, today) : []), [life, today]);
  const ahead = useMemo(() => (life ? plans(life, today) : []), [life, today]);
  if (!life) return null;
  const period = recent ? (recent.since === recent.until ? monthTitle(recent.until) : `${monthTitle(recent.since)} – ${monthTitle(recent.until)}`) : '';
  const stale = recent && recent.until < today.slice(0, 7);
  return (
    <Screen padTop={false}>
      <Card>
        <T kind="tiny" soft>
          LATELY
        </T>
        {recent ? (
          <View style={{ gap: 6 }}>
            <T kind="small" soft>
              {period}
              {stale ? '. Add newer downloads to see your life now.' : ''}
            </T>
            {recent.people.length ? <T kind="small">In touch most with {recent.people.map(([name]) => name).join(', ')}.</T> : null}
            {recent.newer.length ? <T kind="small">New in your life: {recent.newer.join(', ')}.</T> : null}
            {recent.drifted.map((d) => (
              <T kind="small" key={d.name}>
                You wrote to {d.name} {count(d.then, 'time')} in these months a year before, and {d.now ? count(d.now, 'time') : 'not at all'} now.
              </T>
            ))}
            {recent.music.length ? <T kind="small">Listening to {recent.music.join(', ')}.</T> : null}
            {recent.places.length ? <T kind="small">Photos from {recent.places.join(', ')}.</T> : null}
          </View>
        ) : (
          <T kind="small" soft>
            Add your photos and chats, and this shows who you&apos;re in touch with now, and what has changed.
          </T>
        )}
      </Card>

      <Card>
        <T kind="tiny" soft>
          COMING UP
        </T>
        {soon.length ? (
          soon.slice(0, 10).map((item, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <T kind="small" soft style={{ width: 92 }}>
                {inWords(item.day, today)}
              </T>
              <T kind="small" style={{ flex: 1 }}>
                {item.text}
              </T>
            </View>
          ))
        ) : (
          <T kind="small" soft>
            Nothing in the next few weeks. Anniversaries of your notes and trips show here, and plans you write.
          </T>
        )}
      </Card>

      <Card>
        <T kind="tiny" soft>
          MY PLANS
        </T>
        {ahead.length ? (
          ahead.map((note) => <NoteLine key={note.id} note={note} />)
        ) : (
          <T kind="small" soft>
            Write a plan as a note with a date ahead: &quot;Visit Grandpa&quot; in May, or &quot;Japan again&quot; in{' '}
            {Number(today.slice(0, 4)) + 1}. It shows here and comes up when its time comes.
          </T>
        )}
        <Button
          title="Add a plan"
          kind="plain"
          onPress={() => router.push({ pathname: '/note', params: { date: String(Number(today.slice(0, 4)) + 1) } })}
        />
      </Card>
      <T kind="tiny" soft>
        {when(today)}
      </T>
    </Screen>
  );
}
