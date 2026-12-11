// The people you talked to: when you first and last wrote, how much, and your busiest year together.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { count, when } from '../../core/dates.ts';
import { Button, Card, Chip, Screen, T, Title } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { useColors } from '../../ui/theme';

export default function People() {
  const { life } = useLife();
  const c = useColors();
  const [groups, setGroups] = useState(false);
  const people = (life?.people ?? []).filter((p) => groups || !p.group).slice(0, 60);
  if (!life?.people.length) {
    return (
      <Screen tab>
        <Title title="People" />
        <Card>
          <T kind="subheading">No chats yet</T>
          <T kind="small" soft>
            Add your WhatsApp, Telegram, Messenger or Instagram chats. Lifekeeper reads who you talked to and when, not what
            you wrote.
          </T>
          <Button title="Add my chats" kind="plain" onPress={() => router.push('/more')} />
        </Card>
      </Screen>
    );
  }
  return (
    <Screen tab>
      <Title title="People" />
      <T kind="small" soft>
        The people you wrote to most, with the first and the last time. Tap someone to open the year you wrote most.
      </T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip title="People" on={!groups} onPress={() => setGroups(false)} />
        <Chip title="With group chats" on={groups} onPress={() => setGroups(true)} />
      </View>
      <Card>
        {people.map((person, i) => (
          <Pressable
            key={person.name}
            accessibilityRole="button"
            onPress={() => person.busiest && router.push(`/year/${person.busiest}`)}
            style={{ gap: 2, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <T kind="subheading" style={{ flex: 1 }} lines={1}>
                {person.name}
              </T>
              <T kind="small" soft>
                {count(person.messages, 'message')}
              </T>
            </View>
            <T kind="small" soft>
              {person.first === person.last ? when(person.first) : `${when(person.first)} – ${when(person.last)}`}
              {person.busiest ? ` · most in ${person.busiest}` : ''}
            </T>
          </Pressable>
        ))}
      </Card>
    </Screen>
  );
}
