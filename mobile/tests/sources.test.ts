// The buttons under "Add chats, posts and music" say where they go: an app's name only when they open that app.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SOURCES, type Opener } from '../src/core/sources.ts';

const buttons = SOURCES.flatMap((source) =>
  [source.open, source.androidOpen]
    .filter((opener): opener is Opener => opener !== undefined)
    .map((opener): [string, Opener] => [source.id, opener]),
);

test('a button that opens a page says its web address', () => {
  for (const [id, opener] of buttons) {
    if (opener.app || opener.settings) continue;
    const host = new URL(opener.url).hostname;
    const site = opener.title.replace(/^Open /, '');
    assert.ok(host === site || host.endsWith(`.${site}`), `${id}: "${opener.title}" opens ${host}`);
  }
});

test('a button that names an app opens that app', () => {
  for (const [id, opener] of buttons) {
    if (!opener.app && !opener.settings) continue;
    assert.ok(!/\.(com|org|net)\b/.test(opener.title), `${id}: "${opener.title}" opens an app, not a page`);
  }
});
