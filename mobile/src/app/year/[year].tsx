// A year: its cover, the line that sums it up, and each month with its photos and what happened.

import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { count, MONTH_NAMES } from '../../core/dates.ts';
import type { MonthView } from '../../core/life.ts';
import { Button, Card, Icon, Screen, T, TapCard } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { Mosaic, MonthFacts, NoteLine, pickAcross, Strip, YearFacts } from '../../ui/parts';
import { hue, useColors } from '../../ui/theme';

export default function Year() {
  const { year: key } = useLocalSearchParams<{ year: string }>();
  const { life } = useLife();
  const c = useColors();
  const year = life?.years.find((y) => y.year === key);
  if (!year) {
    return (
      <Screen padTop={false}>
        <T soft>Nothing here yet.</T>
      </Screen>
    );
  }
  const index = life?.years.indexOf(year) ?? -1;
  const before = index > 0 ? life?.years[index - 1] : undefined;
  const after = life && index < life.years.length - 1 ? life.years[index + 1] : undefined;
  const cover = pickAcross(year, 3);
  return (
    <Screen padTop={false}>
      <View style={{ gap: 6 }}>
        <T kind="title">{year.year}</T>
        {year.home ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="home" size={14} color={hue.home} />
            <T kind="small" soft>
              Home: {year.home}
            </T>
          </View>
        ) : null}
      </View>
      {cover.length ? (
        <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
          <Mosaic ids={cover} height={200} />
          <View style={{ padding: 16, gap: 10 }}>
            {year.line ? <T kind="small">{year.line}</T> : null}
            <YearFacts year={year} />
          </View>
        </Card>
      ) : year.line ? (
        <T>{year.line}</T>
      ) : null}
      {year.yearNotes.map((note) => (
        <NoteLine key={note.id} note={note} showDate={false} />
      ))}
      {year.months.map((month) => (
        <MonthCard key={month.month} month={month} />
      ))}
      <Button
        title={`Add a note for ${year.year}`}
        icon="note"
        kind="plain"
        onPress={() => router.push({ pathname: '/note', params: { date: year.year } })}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        {before ? (
          <Pressable accessibilityRole="button" onPress={() => router.replace(`/year/${before.year}`)} hitSlop={12}>
            <T kind="subheading" style={{ color: c.accent }}>
              ‹ {before.year}
            </T>
          </Pressable>
        ) : (
          <View />
        )}
        {after ? (
          <Pressable accessibilityRole="button" onPress={() => router.replace(`/year/${after.year}`)} hitSlop={12}>
            <T kind="subheading" style={{ color: c.accent }}>
              {after.year} ›
            </T>
          </Pressable>
        ) : null}
      </View>
    </Screen>
  );
}

/** A month of the year: tap anywhere on it to open the month with all its photos. */
function MonthCard({ month }: { month: MonthView }) {
  const c = useColors();
  const name = MONTH_NAMES[Number(month.month.slice(5)) - 1];
  return (
    <TapCard
      label={`${name}${month.photos ? `, ${count(month.photos, 'photo')}` : ''}`}
      hint="Opens the month"
      onPress={() => router.push(`/month/${month.month}`)}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <T kind="display" style={{ flex: 1, fontSize: 22, lineHeight: 28 }}>
          {name}
        </T>
        <T kind="small" style={{ color: c.accent, fontWeight: '600' }}>
          {month.photos ? `${count(month.photos, 'photo')} ›` : '›'}
        </T>
      </View>
      <Strip ids={month.photoIds} n={5} />
      <MonthFacts month={month} />
    </TapCard>
  );
}
