// The people you talked to: when you first and last wrote, how much, and your busiest year together.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { thousands, when } from '../../core/dates.ts';
import { Avatar, Button, Card, Group, IconTile, Screen, Segmented, T, Title } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { useColors } from '../../ui/theme';

export default function People() {
  const { life } = useLife();
  const c = useColors();
  const [groups, setGroups] = useState(false);
  const people = (life?.people ?? []).filter((p) => groups || !p.group).slice(0, 60);
  const most = Math.max(1, ...people.map((p) => p.messages));
  if (!life?.people.length) {
    return (
      <Screen tab>
        <Title title="People" />
        <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <IconTile name="message" tint="people" />
          <View style={{ flex: 1, gap: 8 }}>
            <T kind="subheading">No chats yet</T>
            <T kind="small" soft>
              Add your WhatsApp, Telegram, Messenger or Instagram chats. Selfkeeper reads who you talked to and when, not what
              you wrote.
            </T>
            <Button title="Add my chats" icon="download" kind="plain" onPress={() => router.push('/more')} />
          </View>
        </Card>
      </Screen>
    );
  }
  return (
    <Screen tab>
      <Title title="People" sub="Who I wrote to most, from the first message to the last. Tap someone for our busiest year." />
      <View style={{ alignSelf: 'flex-start' }}>
        <Segmented
          value={groups}
          onChange={setGroups}
          options={[
            { title: 'People', value: false },
            { title: 'With group chats', value: true },
          ]}
        />
      </View>
      <Group>
        {people.map((person, i) => (
          <Pressable
            key={person.name}
            accessibilityRole="button"
            accessibilityLabel={`${person.name}, ${thousands(person.messages)} messages`}
            onPress={() => person.busiest && router.push(`/year/${person.busiest}`)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, backgroundColor: pressed ? c.field : 'transparent' })}
          >
            <Avatar name={person.name} size={40} />
            <View
              style={{
                flex: 1,
                gap: 4,
                paddingVertical: 12,
                paddingRight: 16,
                borderBottomWidth: i < people.length - 1 ? 1 : 0,
                borderBottomColor: c.line,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                <T kind="subheading" style={{ flex: 1 }} lines={1}>
                  {person.name}
                </T>
                <T kind="tiny" soft>
                  {thousands(person.messages)}
                </T>
              </View>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: c.field, overflow: 'hidden' }}>
                <View style={{ width: `${Math.max(4, (person.messages / most) * 100)}%`, height: '100%', backgroundColor: c.accent, opacity: 0.75 }} />
              </View>
              <T kind="tiny" soft lines={2}>
                {person.first === person.last ? when(person.first) : `${when(person.first)} – ${when(person.last)}`}
                {person.busiest ? ` · most in ${person.busiest}` : ''}
              </T>
            </View>
          </Pressable>
        ))}
      </Group>
    </Screen>
  );
}
