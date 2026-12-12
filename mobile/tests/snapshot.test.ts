// A snapshot from a computer (lifekeeper.py --snapshot, fixture demo-snapshot.json) opened on the phone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';

import { buildLife } from '../src/core/life.ts';
import { lifeSoFar } from '../src/core/moments.ts';
import { Towns } from '../src/core/places.ts';
import { FileLife, lifeToJson, readFiles } from '../src/core/readers.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url));
const towns = new Towns(gunzipSync(read('../assets/towns.tsv.gz')).toString('utf8'));
const demo = JSON.parse(read('fixtures/demo-life.json').toString());
const phonePhotos = JSON.parse(read('fixtures/demo-photos.json').toString()).photos;
const SAME = ['me', 'visits', 'sent', 'talk', 'people', 'posts', 'notes', 'work', 'music', 'watched', 'books', 'calendar', 'kept',
  'searches', 'asked', 'hours', 'moods', 'diary', 'stories', 'comments', 'periods', 'told_homes', 'told_trips', 'located'];

async function opened(): Promise<FileLife> {
  const bytes = new Uint8Array(read('fixtures/demo-snapshot.json'));
  return readFiles([{ name: 'my-life.selfkeeper.json', read: () => bytes }], [], towns);
}

test('a snapshot holds what the computer read', async () => {
  const files = await opened();
  const mine = lifeToJson(files) as Record<string, unknown>;
  for (const key of SAME) assert.deepEqual(mine[key], demo.life[key], key);
  assert.equal(files.read.get('snapshots from a computer'), 1);
  assert.equal(files.read.get('photos'), undefined, 'photos are counted again on the phone');
});

test('with no photos on the phone, the snapshot gives the page\'s months and trips', async () => {
  const life = buildLife([], [], [], towns, await opened());
  assert.deepEqual(life.trips, demo.trips);
  assert.equal(life.photos, 242);
  for (const [month, want] of Object.entries<{ photos: number; places: [string, number][] }>(demo.months)) {
    assert.equal(life.months.get(month)?.photos, want.photos, month);
    assert.deepEqual(life.months.get(month)?.places, [...want.places].sort((a, b) => b[1] - a[1]), month);
  }
});

test('the same photos on the phone and in the snapshot are counted once', async () => {
  const life = buildLife(phonePhotos, [], [], towns, await opened());
  assert.equal(life.photos, 242);
  assert.deepEqual(life.trips, demo.trips);
  assert.ok(life.months.get('2021-08')?.photoIds.length, 'months with phone photos show the phone\'s pictures');
});

test('a town the town list doesn\'t know gets its country from the snapshot', () => {
  const files = new FileLife();
  files.located.set('Home Town', new Map([['2020-01-01', 1], ['2020-02-01', 1], ['2020-03-01', 1]]));
  files.located.set('Tiny Village', new Map([['2020-02-10', 2], ['2020-02-11', 1]]));
  files.countries.set('Tiny Village', 'Montenegro');
  const life = buildLife([], [], [], towns, files);
  assert.deepEqual(life.trips.map((trip) => [trip.places, trip.countries]), [[['Tiny Village'], ['Montenegro']]]);
  assert.equal(life.countryOf('Tiny Village'), 'Montenegro');
});

test('the first photo can be one the computer counted, years before the phone\'s', async () => {
  const last = phonePhotos[phonePhotos.length - 1];
  const life = buildLife([last], [], [], towns, await opened());
  const first = Object.keys(demo.months).filter((month) => demo.months[month].photos > 0).sort()[0];
  assert.equal(lifeSoFar(life, new Map([[last.id, last]]))?.firstPhoto?.day, first);
});

test('home covers its neighbors: Brooklyn isn\'t a trip when you said you live in New York', () => {
  const photos = [];
  for (let m = 6; m <= 12; m++) {
    for (const [d, place] of [[3, 'Manhattan'], [9, 'Brooklyn'], [15, 'New York City'], [21, 'Manhattan'], [27, 'Yonkers']] as const) {
      photos.push({ id: `${m}-${d}`, day: `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, lat: null, lon: null, place });
    }
  }
  photos.push({ id: 'nl1', day: '2026-08-12', lat: null, lon: null, place: 'Philadelphia' }, { id: 'nl2', day: '2026-08-13', lat: null, lon: null, place: 'Philadelphia' });
  const life = buildLife(photos, [], [{ id: 'h', place: 'New York', from: '2026-06', until: '' }], towns, new FileLife());
  assert.deepEqual(life.trips.map((trip) => trip.places), [['Philadelphia']]); // 130 km away: a trip
});
