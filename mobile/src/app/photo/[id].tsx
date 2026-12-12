import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

import { when } from '../../core/dates.ts';
import { photoUri } from '../../data/photos';
import { Icon, Screen, T, Thumb } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { hue, space } from '../../ui/theme';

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
        <Thumb id={id} size={side} radius={16} sample place={photo?.place} />
      ) : (
        <Image
          source={{ uri: photoUri(id) }}
          style={{ width: side, height: Math.min(side * 1.33, height * 0.7), borderRadius: 16, borderCurve: 'continuous' }}
          contentFit="contain"
        />
      )}
      {photo ? <T kind="display">{when(photo.day)}</T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="place" size={15} color={hue.place} />
        <T soft>{photo?.place ?? 'No place was saved with this photo.'}</T>
      </View>
      {source === 'sample' ? (
        <T kind="small" soft>
          A made-up photo.
        </T>
      ) : null}
    </Screen>
  );
}
