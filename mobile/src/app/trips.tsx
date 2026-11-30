import { router } from 'expo-router';

import { Card, Screen, T } from '../ui/kit';
import { useLife } from '../ui/LifeContext';
import { tripLine } from '../ui/parts';
import { tripPlaces } from '../core/life.ts';
import { Pressable } from 'react-native';

export default function Trips() {
  const { life } = useLife();
  const trips = [...(life?.trips ?? [])].reverse(); // the latest first, like the page's Trips table
  return (
    <Screen padTop={false}>
      <T soft>
        Days spent away from home, worked out from where your photos were taken. If Lifekeeper got home wrong, say where
        you lived under &quot;Where I lived&quot;.
      </T>
      {trips.length === 0 ? (
        <Card>
          <T kind="small" soft>
            No trips yet. Trips appear when your photos have places, and some of them are away from home.
          </T>
        </Card>
      ) : null}
      {trips.map((trip) => (
        <Pressable key={trip.start} accessibilityRole="button" onPress={() => router.push(`/month/${trip.start.slice(0, 7)}`)}>
          <Card>
            <T kind="subheading">
              {tripPlaces(trip)}
              {trip.countries.length ? <T soft>{` (${trip.countries.slice(0, 3).join(', ')})`}</T> : null}
            </T>
            <T kind="small" soft>
              {tripLine(trip)}
            </T>
            {trip.note ? <T kind="small">{trip.note}</T> : null}
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
