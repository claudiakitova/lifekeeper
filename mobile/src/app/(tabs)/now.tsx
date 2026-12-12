// Now: what has changed lately, what's coming up in the next weeks, and the plans you've written down.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { count, monthTitle, SHORT, when } from '../../core/dates.ts';
import { comingUp, inWords, lately, plans } from '../../core/moments.ts';
import { Button, Card, DateBadge, Heading, Icon, Screen, T, Title, type IconName } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { NoteLine } from '../../ui/parts';
import { hue, type Hue } from '../../ui/theme';

function Line({ icon, tint, children }: { icon: IconName; tint: Hue; children: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      <View style={{ width: 20, alignItems: 'center', paddingTop: 2 }}>
        <Icon name={icon} size={16} color={hue[tint]} />
      </View>
      <T kind="small" style={{ flex: 1 }}>
        {children}
      </T>
    </View>
  );
}

export default function Now() {
  const { life, today } = useLife();
  const recent = useMemo(() => (life ? lately(life, today) : null), [life, today]);
  const soon = useMemo(() => (life ? comingUp(life, today) : []), [life, today]);
  const ahead = useMemo(() => (life ? plans(life, today) : []), [life, today]);
  if (!life) return null;
  const period = recent ? (recent.since === recent.until ? monthTitle(recent.until) : `${monthTitle(recent.since)} – ${monthTitle(recent.until)}`) : '';
  const stale = recent && recent.until < today.slice(0, 7);
  return (
    <Screen tab>
      <Title title="Now" sub={when(today)} />

      <Heading title="Lately" detail={period || undefined} />
      <Card>
        {recent ? (
          <View style={{ gap: 10 }}>
            {stale ? (
              <T kind="tiny" soft>
                Add newer downloads to see your life now.
              </T>
            ) : null}
            {recent.people.length ? (
              <Line icon="message" tint="people">{`In touch most with ${recent.people.map(([name]) => name).join(', ')}.`}</Line>
            ) : null}
            {recent.newer.length ? <Line icon="ai" tint="trip">{`New in your life: ${recent.newer.join(', ')}.`}</Line> : null}
            {recent.drifted.map((d) => (
              <Line key={d.name} icon="past" tint="plain">
                {`You wrote to ${d.name} ${count(d.then, 'time')} in these months a year before, and ${d.now ? count(d.now, 'time') : 'not at all'} now.`}
              </Line>
            ))}
            {recent.music.length ? <Line icon="music" tint="music">{`Listening to ${recent.music.join(', ')}.`}</Line> : null}
            {recent.places.length ? <Line icon="place" tint="place">{`Photos from ${recent.places.join(', ')}.`}</Line> : null}
          </View>
        ) : (
          <T kind="small" soft>
            Add your photos and chats, and this shows who you&apos;re in touch with now, and what has changed.
          </T>
        )}
      </Card>

      <Heading title="Coming up" detail="next few weeks" />
      <Card>
        {soon.length ? (
          soon.slice(0, 10).map((item, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <DateBadge month={SHORT[Number(item.day.slice(5, 7)) - 1]} day={String(Number(item.day.slice(8, 10)))} />
              <View style={{ flex: 1, gap: 1 }}>
                <T kind="small">{item.text}</T>
                <T kind="tiny" soft>
                  {item.kind === 'plan' ? `Plan · ${inWords(item.day, today)}` : inWords(item.day, today)}
                </T>
              </View>
            </View>
          ))
        ) : (
          <T kind="small" soft>
            Nothing in the next few weeks. Anniversaries of your notes and trips show here, and plans you write.
          </T>
        )}
      </Card>

      <Heading title="My plans" />
      <Card>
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
          icon="plus"
          onPress={() => router.push({ pathname: '/note', params: { date: String(Number(today.slice(0, 4)) + 1) } })}
        />
      </Card>
    </Screen>
  );
}
