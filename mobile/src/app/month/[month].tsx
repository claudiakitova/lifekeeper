import { router, useLocalSearchParams } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

import { count, monthTitle } from '../../core/dates.ts';
import { Button, Screen, T, Thumb } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { MonthFacts } from '../../ui/parts';
import { space } from '../../ui/theme';

const SHOWN = 300; // a month with more photos shows the first 300; the rest are counted

export default function Month() {
  const { month: key } = useLocalSearchParams<{ month: string }>();
  const { life, photos, source } = useLife();
  const { width } = useWindowDimensions();
  const month = life?.months.get(key);
  const columns = 3;
  const gap = 6;
  const size = Math.floor((Math.min(width, 700) - space.gutter * 2 - gap * (columns - 1)) / columns);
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
      <MonthFacts month={month} />
      <Button
        title="Add a note for this month"
        kind="plain"
        onPress={() => router.push({ pathname: '/note', params: { date: month.month } })}
      />
      {month.photoIds.length ? (
        <>
          <T kind="small" soft>
            {count(month.photos, 'photo')}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
            {month.photoIds.slice(0, SHOWN).map((id) => (
              <Thumb
                key={id}
                id={id}
                size={size}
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
