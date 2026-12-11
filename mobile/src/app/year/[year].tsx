import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { count, MONTH_NAMES } from '../../core/dates.ts';
import type { MonthView } from '../../core/life.ts';
import { Button, Screen, T } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { MonthFacts, NoteLine, Strip } from '../../ui/parts';
import { space, useColors } from '../../ui/theme';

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
  return (
    <Screen padTop={false}>
      <T kind="title">{year.year}</T>
      {year.line ? <T>{year.line}</T> : null}
      {year.home ? <T kind="small" soft>Home: {year.home}</T> : null}
      {year.yearNotes.map((note) => (
        <NoteLine key={note.id} note={note} showDate={false} />
      ))}
      {year.months.map((month) => (
        <MonthCard key={month.month} month={month} />
      ))}
      <Button title={`Add a note for ${year.year}`} kind="plain" onPress={() => router.push({ pathname: '/note', params: { date: year.year } })} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
        {before ? (
          <Pressable accessibilityRole="button" onPress={() => router.replace(`/year/${before.year}`)} hitSlop={10}>
            <T soft style={{ color: c.soft }}>‹ {before.year}</T>
          </Pressable>
        ) : (
          <View />
        )}
        {after ? (
          <Pressable accessibilityRole="button" onPress={() => router.replace(`/year/${after.year}`)} hitSlop={10}>
            <T soft>{after.year} ›</T>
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}${month.photos ? `, ${count(month.photos, 'photo')}` : ''}`}
      accessibilityHint="Opens the month"
      onPress={() => router.push(`/month/${month.month}`)}
      style={({ pressed }) => [styles.month, { backgroundColor: c.card, borderColor: c.line, opacity: pressed ? 0.8 : 1 }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <T kind="subheading" style={{ flex: 1 }}>
          {name}
        </T>
        <T kind="small" soft>
          {month.photos ? `${count(month.photos, 'photo')} ›` : '›'}
        </T>
      </View>
      <Strip ids={month.photoIds} n={5} />
      <MonthFacts month={month} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  month: { borderWidth: 1, borderRadius: space.radius, padding: 18, gap: 10 },
});
