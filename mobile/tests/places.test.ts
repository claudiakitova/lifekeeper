// The phone's places code against what toolkit/lifekeeper/places.py says (fixtures from scripts/make_fixtures.py).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';

import { fixed1, homes, trips, Towns, visits, type DaysByPlace } from '../src/core/places.ts';

const here = new URL('.', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, here));
const towns = new Towns(gunzipSync(read('../assets/towns.tsv.gz')).toString('utf8'));

test('the town list is the same file as the toolkit', () => {
  assert.deepEqual(read('../assets/towns.tsv.gz'), read('../../toolkit/lifekeeper/cities.tsv.gz'));
});

test('locations are named as the toolkit names them', () => {
  const cases = JSON.parse(read('fixtures/towns.json').toString());
  assert.ok(cases.length > 2000);
  for (const { lat, lon, found, label, name } of cases) {
    const mine = towns.townAt(lat, lon);
    const where = `at ${lat}, ${lon}`;
    if (found === null) assert.equal(mine, null, where);
    else {
      assert.ok(mine, where);
      assert.equal(mine.name, found.name, where);
      assert.equal(mine.country, found.country, where);
      assert.ok(Math.abs(mine.km - found.km) < 1e-9, where);
    }
    assert.equal(towns.placeLabel(lat, lon), label, where);
    assert.equal(towns.placeName(lat, lon), name, where);
  }
});

test('coordinates round like Python', () => {
  for (const [x, want] of [[0.15, '0.1'], [12.25, '12.2'], [-12.25, '-12.2'], [0.75, '0.8'], [-0.25, '-0.2'], [2.65, '2.6'], [1.05, '1.1']] as const) {
    assert.equal(fixed1(x), want, String(x));
  }
});

test('visits, homes and trips come out as in the toolkit', () => {
  const cases = JSON.parse(read('fixtures/journeys.json').toString());
  assert.ok(cases.length >= 20);
  for (const [n, c] of cases.entries()) {
    const byPlace: DaysByPlace = new Map(c.daysByPlace.map(([place, days]: [string, [string, number][]]) => [place, new Map(days)]));
    assert.deepEqual(visits(byPlace), c.visits, `visits in case ${n}`);
    assert.deepEqual([...homes(byPlace, c.told).entries()], c.homes, `homes in case ${n}`);
    assert.deepEqual(trips(byPlace, towns, c.told, c.notes, c.told_trips), c.trips, `trips in case ${n}`);
  }
});

test('home is worked out month by month', () => {
  const day = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const berlin = new Map<string, number>();
  for (const y of [2020, 2021]) for (let m = 1; m <= 12; m++) for (const d of [3, 17]) if (!(y === 2021 && m >= 3 && m <= 5)) berlin.set(day(y, m, d), 1);
  const porto = new Map<string, number>();
  for (const m of [3, 4, 5]) for (const d of [5, 12, 20]) porto.set(day(2021, m, d), 1);
  const byPlace: DaysByPlace = new Map([['Berlin', berlin], ['Porto', porto]]);
  const home = homes(byPlace);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((m) => home.get(day(2021, m, 1).slice(0, 7))), ['Berlin', 'Berlin', 'Porto', 'Porto', 'Porto', 'Berlin', 'Berlin']);
  assert.deepEqual(trips(byPlace, towns), []); // three months is a home, not a trip
  byPlace.set('Oslo', new Map([['2022-01-10', 1], ['2022-02-10', 1], ['2022-02-20', 1]]));
  assert.equal(homes(byPlace).get('2022-01'), 'Oslo'); // two months at the end of the photos: you moved
});
