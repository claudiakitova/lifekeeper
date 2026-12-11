// Places: where I lived, and the trips away from it, both worked out from where the photos were taken.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { homeRuns, tripPlaces } from '../../core/life.ts';
import type { Trip } from '../../core/places.ts';
import { Button, Card, Heading, Icon, Screen, T, TapCard, Title } from '../../ui/kit';
import { useLife } from '../../ui/LifeContext';
import { Mosaic, period, tripLine, tripPhotos } from '../../ui/parts';
import { hue, useColors } from '../../ui/theme';

export default function Places() {
  const { life, homes } = useLife();
  const c = useColors();
  const runs = life ? [...homeRuns(life.homes)].reverse() : []; // the latest home first, like the trips
  const trips = [...(life?.trips ?? [])].reverse(); // the latest first, like the page's Trips table
  return (
    <Screen tab>
      <Title title="Places" sub="Where I've lived and everywhere I've been." />

      <Heading title="Where I lived" detail="newest first" />
      <Card style={{ gap: 0 }}>
        {runs.length ? (
          runs.map((run, i) => (
            <View key={`${run.place}${run.from}`} style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ alignItems: 'center', width: 14 }}>
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    marginTop: 5,
                    backgroundColor: i ? c.card : hue.home,
                    borderWidth: 2,
                    borderColor: hue.home,
                  }}
                />
                {i < runs.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: c.line, marginVertical: 2 }} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: i < runs.length - 1 ? 16 : 4 }}>
                <T kind="subheading">{run.place}</T>
                <T kind="small" soft>
                  {period(run.from, run.until)}
                </T>
              </View>
            </View>
          ))
        ) : (
          <T kind="small" soft>
            No guess yet: it needs photos with places.
          </T>
        )}
        <T kind="tiny" soft style={{ marginTop: 10 }}>
          {homes.length
            ? 'What you said, and Lifekeeper’s guess for the other years.'
            : 'Lifekeeper’s guess: the town your photos were taken in across the most months of each year.'}
        </T>
        <View style={{ marginTop: 12 }}>
          <Button
            title={homes.length ? 'Change where I lived' : 'Say where I lived'}
            icon="home"
            kind="plain"
            onPress={() => router.push('/homes')}
          />
        </View>
      </Card>

      <Heading title="Trips" detail={trips.length ? `${trips.length} · newest first` : undefined} />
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
  const shown = useMemo(() => (life ? tripPhotos(trip, life, photos, 3) : []), [trip, life, photos]);
  return (
    <TapCard
      hint="Opens the month it started"
      onPress={() => router.push(`/month/${trip.start.slice(0, 7)}`)}
      style={{ padding: 0, gap: 0, overflow: 'hidden' }}
    >
      <Mosaic ids={shown} height={shown.length > 1 ? 150 : 130} />
      <View style={{ padding: 16, gap: 6 }}>
        <T kind="heading">{tripPlaces(trip)}</T>
        {trip.countries.length ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="globe" size={13} color={hue.place} />
            <T kind="small" soft>
              {trip.countries.slice(0, 3).join(', ')}
            </T>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="calendar" size={13} color={hue.trip} />
          <T kind="small" soft>
            {tripLine(trip)}
          </T>
        </View>
        {trip.note ? <T kind="small">{trip.note}</T> : null}
      </View>
    </TapCard>
  );
}
