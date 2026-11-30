// Makes src/data/sample-life.json: Mira Novak's made-up life (demo/exports), read by the app's own readers, for
// "Look around a made-up life first", the screenshots and App Review.   npm run sample
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

import { Towns } from '../src/core/places.ts';
import { FileLife, lifeToJson, readFiles } from '../src/core/readers.ts';
import { sampleJson } from '../src/core/sample.ts';
import { exportEntries, folderFiles } from '../tests/walk.ts';

export async function makeSample(): Promise<string> {
  const towns = new Towns(gunzipSync(readFileSync(new URL('../assets/towns.tsv.gz', import.meta.url))).toString('utf8'));
  const folder = folderFiles(new URL('../../demo/exports', import.meta.url));
  const files = new FileLife();
  await readFiles(await exportEntries(folder, files.skipped), [], towns, files);
  return sampleJson(folder.get('takeout-20250901T000000Z-001.zip') as Uint8Array, lifeToJson(files), towns);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  makeSample().then((json) => {
    writeFileSync(new URL('../src/data/sample-life.json', import.meta.url), json);
    console.log('wrote src/data/sample-life.json');
  });
}
