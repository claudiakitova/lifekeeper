import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { count, MONTH_NAMES } from '../../core/dates.ts';
import { Button, Card, Screen, T, Thumb } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { MonthFacts, NoteLine } from '../../ui/parts';
import { useColors } from '../../ui/theme';

export default function Year() {
  const { year: key } = useLocalSearchParams<{ year: string }>();
  const { life, photos, source } = useLife();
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
      {year.home ? <T soft>Home: {year.home}</T> : null}
      {year.yearNotes.map((note) => (
        <NoteLine key={note.id} note={note} showDate={false} />
      ))}
      {year.months.map((month) => (
        <Card key={month.month}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/month/${month.month}`)}
            style={{ flexDirection: 'row', alignItems: 'baseline' }}
          >
            <T kind="subheading" style={{ flex: 1 }}>
              {MONTH_NAMES[Number(month.month.slice(5)) - 1]}
            </T>
            <T kind="small" soft>
              {month.photos ? `${count(month.photos, 'photo')} ›` : '›'}
            </T>
          </Pressable>
          <MonthFacts month={month} />
          {month.photoIds.length ? (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {month.photoIds.slice(0, 5).map((id) => (
                <Thumb
                  key={id}
                  id={id}
                  size={56}
                  sample={source === 'sample'}
                  place={photos.get(id)?.place}
                  onPress={() => router.push({ pathname: '/photo/[id]', params: { id } })}
                />
              ))}
            </View>
          ) : null}
        </Card>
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
