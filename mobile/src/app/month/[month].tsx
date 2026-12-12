// A month: what happened, then every photo, edge to edge like the Photos app.

import { router, useLocalSearchParams } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

import { count, monthTitle } from '../../core/dates.ts';
import { Button, Card, Label, Screen, T, Thumb } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { MonthFacts } from '../../ui/parts';
import { space, useColors } from '../../ui/theme';

const SHOWN = 300; // a month with more photos shows the first 300; the rest are counted

export default function Month() {
  const { month: key } = useLocalSearchParams<{ month: string }>();
  const { life, photos, source } = useLife();
  const { width } = useWindowDimensions();
  const c = useColors();
  const month = life?.months.get(key);
  const columns = 3;
  const gap = 2;
  const full = Math.min(width, 700);
  const size = Math.floor((full - gap * (columns - 1)) / columns);
  if (!month) {
    return (
      <Screen padTop={false}>
        <T soft>Nothing here yet.</T>
      </Screen>
    );
  }
  return (
    <Screen padTop={false}>
      <T kind="title">{monthTitle(month.month)}</T>
      <Card>
        <MonthFacts month={month} />
        <Button
          title="Add a note for this month"
          icon="note"
          kind="plain"
          onPress={() => router.push({ pathname: '/note', params: { date: month.month } })}
        />
      </Card>
      {month.photoIds.length ? (
        <>
          <Label color={c.accent}>{count(month.photos, 'photo')}</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap, marginHorizontal: -space.gutter }}>
            {month.photoIds.slice(0, SHOWN).map((id) => (
              <Thumb
                key={id}
                id={id}
                size={size}
                radius={0}
                sample={source === 'sample'}
                place={photos.get(id)?.place}
                onPress={() => router.push({ pathname: '/photo/[id]', params: { id } })}
              />
            ))}
          </View>
          {month.photoIds.length > SHOWN ? (
            <T kind="small" soft>
              And {count(month.photoIds.length - SHOWN, 'more photo')}.
            </T>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
