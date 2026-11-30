import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { count, joined, monthTitle, noteDate, photoDay, span, thousands, when } from '../src/core/dates.ts';

const fixtures = JSON.parse(readFileSync(new URL('fixtures/dates.json', import.meta.url)).toString());

test('dates read as on the page', () => {
  for (const [day, text] of Object.entries(fixtures.when)) assert.equal(when(day), text);
  for (const [a, b, text] of fixtures.span) assert.equal(span(a, b), text, `${a} – ${b}`);
  assert.equal(monthTitle('2021-08'), 'August 2021');
});

test('numbers and lists', () => {
  assert.equal(thousands(12500), '12,500');
  assert.equal(thousands(999), '999');
  assert.equal(count(1, 'photo'), '1 photo');
  assert.equal(count(1204, 'photo'), '1,204 photos');
  assert.equal(joined(['Berlin']), 'Berlin');
  assert.equal(joined(['Berlin', 'Lisbon', 'Porto']), 'Berlin, Lisbon and Porto');
});

test("a camera's unset clock isn't a date", () => {
  assert.equal(photoDay('2000-01-01'), null);
  assert.equal(photoDay('1970-01-01'), null);
  assert.equal(photoDay('0000-00-00'), null);
  assert.equal(photoDay('2019-06-14'), '2019-06-14');
  assert.equal(photoDay('2999-06-14', 2026), null);
});

test('a note can be dated by a year, a month or a day', () => {
  assert.equal(noteDate('2021', '', ''), '2021');
  assert.equal(noteDate('2021', '3', ''), '2021-03');
  assert.equal(noteDate('2021', '3', '14'), '2021-03-14');
  assert.equal(noteDate('2021', '2', '30'), null);
  assert.equal(noteDate('21', '', ''), null);
  assert.equal(noteDate('2021', '', '14'), null);
});
