import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

import { when } from '../../core/dates.ts';
import { photoUri } from '../../data/photos';
import { Screen, T } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { placeColor, space } from '../../ui/theme';

export default function Photo() {
  const { id } = useLocalSearchParams<{ id: string }>(); // a library ID, which can hold slashes
  const { photos, source } = useLife();
  const { width, height } = useWindowDimensions();
  const photo = photos.get(id);
  const side = Math.min(width - space.gutter * 2, 700);
  return (
    <Screen padTop={false}>
      <Stack.Screen options={{ title: photo ? when(photo.day) : '' }} />
      {source === 'sample' ? (
        <View style={{ width: side, height: side, borderRadius: 12, backgroundColor: placeColor(photo?.place) }} />
      ) : (
        <Image source={{ uri: photoUri(id) }} style={{ width: side, height: Math.min(side * 1.33, height * 0.7), borderRadius: 12 }} contentFit="contain" />
      )}
      {photo ? <T kind="subheading">{when(photo.day)}</T> : null}
      {photo?.place ? <T soft>{photo.place}</T> : <T soft>No place was saved with this photo.</T>}
      {source === 'sample' ? <T kind="small" soft>A made-up photo.</T> : null}
    </Screen>
  );
}
