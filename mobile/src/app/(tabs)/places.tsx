// Places: where I lived, and the trips away from it, both worked out from where the photos were taken.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { homeRuns, tripPlaces } from '../../core/life.ts';
import type { Trip } from '../../core/places.ts';
import { Button, Card, Gap, Label, Screen, T, Title } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { period, Strip, tripLine, tripPhotos } from '../../ui/parts';
import { space, useColors } from '../../ui/theme';

export default function Places() {
  const { life, homes } = useLife();
  const runs = life ? [...homeRuns(life.homes)].reverse() : []; // the latest home first, like the trips
  const trips = [...(life?.trips ?? [])].reverse(); // the latest first, like the page's Trips table
  return (
    <Screen tab>
      <Title title="Places" />

      <Label>Where I lived, newest first</Label>
      <Card>
        {runs.length ? (
          runs.map((run) => (
            <T key={`${run.place}${run.from}`}>
              {run.place}
              <T kind="small" soft>{`  ${period(run.from, run.until)}`}</T>
            </T>
          ))
        ) : (
          <T kind="small" soft>
            No guess yet: it needs photos with places.
          </T>
        )}
        <T kind="tiny" soft>
          {homes.length
            ? 'What you said, and Lifekeeper’s guess for the other years.'
            : 'Lifekeeper’s guess: the town your photos were taken in across the most months of each year.'}
        </T>
        <Button title={homes.length ? 'Change where I lived' : 'Say where I lived'} kind="plain" onPress={() => router.push('/homes')} />
      </Card>

      <Gap size={4} />
      <Label>{trips.length ? `Trips · ${trips.length}, newest first` : 'Trips'}</Label>
      {trips.length === 0 ? (
        <Card>
          <T kind="small" soft>
            No trips yet. Trips appear when your photos have places, and some of them are away from home.
          </T>
        </Card>
      ) : null}
      {trips.map((trip) => (
        <TripCard key={trip.start} trip={trip} />
      ))}
      {trips.length ? (
        <T kind="tiny" soft>
          A trip is days away from home, worked out from where your photos were taken. If home is wrong, the trips are too:
          say where you lived above.
        </T>
      ) : null}
    </Screen>
  );
}

function TripCard({ trip }: { trip: Trip }) {
  const { life, photos } = useLife();
  const c = useColors();
  const shown = useMemo(() => (life ? tripPhotos(trip, life, photos, 4) : []), [trip, life, photos]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Opens the month it started"
      onPress={() => router.push(`/month/${trip.start.slice(0, 7)}`)}
      style={({ pressed }) => [styles.trip, { backgroundColor: c.card, borderColor: c.line, opacity: pressed ? 0.8 : 1 }]}
    >
      <Strip ids={shown} />
      <T kind="subheading">
        {tripPlaces(trip)}
        {trip.countries.length ? <T soft>{` (${trip.countries.slice(0, 3).join(', ')})`}</T> : null}
      </T>
      <T kind="small" soft>
        {tripLine(trip)}
      </T>
      {trip.note ? <T kind="small">{trip.note}</T> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  trip: { borderWidth: 1, borderRadius: space.radius, padding: 18, gap: 8 },
});
