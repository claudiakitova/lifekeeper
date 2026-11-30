// The phone's readers against the toolkit's: every case the toolkit's own format tests check, and the demo person's
// whole folder of exports (fixtures from scripts/make_fixtures.py).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';

import { Towns } from '../src/core/places.ts';
import { FileLife, lifeFromJson, lifeToJson, readFiles } from '../src/core/readers.ts';
import { csvRecords, decode, decodeSlowly, readable } from '../src/core/text.ts';
import { listZip, readZipEntry } from '../src/core/zip.ts';
import { bufferSource, exportEntries, folderFiles } from './walk.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url));
const towns = new Towns(gunzipSync(read('../assets/towns.tsv.gz')).toString('utf8'));

/** Photos and Gmail are read differently on the phone, so what they add is left out of the comparison. */
const PHOTO_COUNTS = new Set(['photos', 'trips', 'photos without a date', 'unreadable photos', 'mailboxes inside zips (unzip them first)']);
const PHONE_COUNTS = /^(photos in downloads|mailboxes)/;
const SAME = ['me', 'visits', 'sent', 'talk', 'people', 'posts', 'notes', 'work', 'music', 'watched', 'books', 'calendar', 'kept',
  'searches', 'asked', 'hours', 'moods', 'diary', 'stories', 'comments', 'periods', 'told_homes'];

function compare(mine: Record<string, unknown>, python: Record<string, unknown>, where: string) {
  for (const key of SAME) assert.deepEqual(mine[key], python[key], `${where}: ${key}`);
  const counts = (pairs: unknown, drop: (key: string) => boolean) => (pairs as [string, number][]).filter(([key]) => !drop(key));
  assert.deepEqual(counts(mine.read, (k) => PHONE_COUNTS.test(k)), counts(python.read, (k) => PHOTO_COUNTS.has(k)), `${where}: read`);
  assert.deepEqual(counts(mine.skipped, (k) => PHONE_COUNTS.test(k)), counts(python.skipped, (k) => PHOTO_COUNTS.has(k)), `${where}: skipped`);
}

async function readCase(files: Map<string, Uint8Array>, me: string[]): Promise<FileLife> {
  const life = new FileLife(me);
  return readFiles(await exportEntries(files, life.skipped), me, towns, life);
}

test('every format the toolkit tests reads the same on the phone', async () => {
  const cases = JSON.parse(read('fixtures/formats.json').toString()) as { test: string; me: string[]; files: Record<string, string>; life: Record<string, unknown> }[];
  assert.ok(cases.length >= 25);
  let compared = 0;
  for (const c of cases) {
    if (Object.keys(c.files).some((name) => name.endsWith('.mbox'))) continue; // Gmail is read on a computer for now
    const files = new Map(Object.entries(c.files).map(([name, b64]) => [name, new Uint8Array(Buffer.from(b64, 'base64'))]));
    const life = await readCase(files, c.me);
    compare(lifeToJson(life) as Record<string, unknown>, c.life, c.test);
    compared += 1;
  }
  assert.ok(compared >= 25, `compared ${compared}`);
});

test("the demo person's exports read the same on the phone", async () => {
  const demo = JSON.parse(read('fixtures/demo-life.json').toString());
  const life = await readCase(folderFiles(new URL('../../demo/exports', import.meta.url).pathname), []);
  compare(lifeToJson(life) as Record<string, unknown>, demo.life, 'demo');
  assert.equal(life.talk.size > 50, true);
});

test('what was read survives being kept and loaded again', async () => {
  const life = await readCase(folderFiles(new URL('../../demo/exports', import.meta.url).pathname), []);
  const again = lifeFromJson(JSON.parse(JSON.stringify(lifeToJson(life))));
  assert.deepEqual(lifeToJson(again), lifeToJson(life));
});

test('zips: the files inside, by name, with their bytes', async () => {
  const bytes = new Uint8Array(read('../../demo/exports/takeout-20250901T000000Z-001.zip'));
  const entries = await listZip(bufferSource(bytes));
  assert.ok(entries.length > 400);
  const keep = entries.find((e) => e.name.endsWith('.json') && e.name.includes('Keep'));
  assert.ok(keep, 'a Keep note in the Takeout zip');
  assert.ok(JSON.parse(decode(await readZipEntry(bufferSource(bytes), keep))).createdTimestampUsec);
});

test('zips over 4 GB (ZIP64) are read the same way', async () => {
  const bytes = new Uint8Array(read('fixtures/zip64.zip'));
  const entries = await listZip(bufferSource(bytes));
  assert.deepEqual(entries.map((e) => e.name), ['first/my_events.csv', 'Été/notes.txt']);
  assert.match(decode(await readZipEntry(bufferSource(bytes), entries[0])), /^date,title,note\n2020-01,Moved to Lisbon,/);
  assert.equal(decode(await readZipEntry(bufferSource(bytes), entries[1])), 'x'.repeat(100));
});

test('text: replacement characters, Meta text and CSV like Python', () => {
  const broken = new Uint8Array([0x61, 0xff, 0xe2, 0x82, 0x62, 0xf0, 0x9f, 0x98, 0x80, 0xc3]);
  assert.equal(decode(broken), decodeSlowly(broken));
  assert.equal(decodeSlowly(broken), 'a��b😀�');
  assert.equal(readable('ZoÃ«'), 'Zoë');
  assert.equal(readable('Zoë'), 'Zoë');
  assert.deepEqual(csvRecords('a,b\n"x, y","say ""hi"""\n\n1\n'), [{ a: 'x, y', b: 'say "hi"' }, { a: '1', b: undefined }]);
});
