// On this day, your life so far, lately and coming up, with the made-up life (Mira, from the demo).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';

import { buildLife } from '../src/core/life.ts';
import { comingUp, lately, lifeSoFar, onThisDay, plans } from '../src/core/moments.ts';
import { Towns } from '../src/core/places.ts';
import { sampleFromJson } from '../src/core/sample.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url));
const towns = new Towns(gunzipSync(read('../assets/towns.tsv.gz')).toString('utf8'));
const { photos, files } = sampleFromJson(JSON.parse(read('../src/data/sample-life.json').toString()));
const life = buildLife(photos, [], [], towns, files);
const photoMap = new Map(photos.map((p) => [p.id, p]));

test('on this day: the same date in earlier years, latest first', () => {
  const days = onThisDay(life, '2026-03-14');
  const met = days.find((d) => d.year === '2021');
  assert.ok(met, 'Mar 14, 2021');
  assert.equal(met.yearsAgo, 5);
  assert.ok(met.moments.some((m) => m.kind === 'note' && m.text.startsWith('Met Leo')));
  assert.deepEqual(days.map((d) => d.year), [...days.map((d) => d.year)].sort().reverse());
  const lisbon = onThisDay(life, '2026-08-15').find((d) => d.year === '2021');
  assert.ok(lisbon?.moments.some((m) => m.kind === 'trip' && m.text.startsWith('In Lisbon')));
});

test('your life so far', () => {
  const sofar = lifeSoFar(life, photoMap);
  assert.ok(sofar);
  assert.equal(sofar.span, 'Since 2019'); // never an end year: it would read like a gravestone
  assert.deepEqual([...sofar.countries].sort(), ['Germany', 'Japan', 'Poland', 'Portugal', 'Turkey']);
  assert.equal(sofar.longestTrip?.places[0], 'Tokyo');
  assert.equal(sofar.firstPhoto?.day, photos[0].day);
  assert.ok(sofar.closest && sofar.closest.messages > 100);
  assert.ok(sofar.favouriteArtist);
  assert.ok(sofar.facts.some((f) => f.endsWith('countries')));
});

test('lately: the last three months against a year before', () => {
  const now = lately(life, '2026-11-30');
  assert.ok(now);
  assert.equal(now.until, '2025-08');
  assert.equal(now.since, '2025-06');
  assert.ok(now.people.length > 0);
});

test('coming up: anniversaries and plans', () => {
  const soon = comingUp(life, '2026-03-01');
  assert.equal(comingUp(life, '2026-04-01').filter((c) => c.day === '2026-04-05').length, 1, 'the Japan trip once, as her note');
  assert.ok(soon.some((c) => c.kind === 'anniversary' && c.day === '2026-03-14' && c.text === '5 years since: Met Leo'));
  const withPlan = buildLife(photos, [{ id: 'p', date: '2026-03-20', title: 'Visit Grandpa', note: '' }, { id: 'q', date: '2027', title: 'Japan again', note: '' }], [], towns, files);
  assert.ok(comingUp(withPlan, '2026-03-01').some((c) => c.kind === 'plan' && c.text === 'Visit Grandpa'));
  assert.deepEqual(plans(withPlan, '2026-03-01').map((n) => n.title), ['Visit Grandpa', 'Japan again']);
});
