// A made-up life to look around with: Mira Novak, who doesn't exist (Berlin, 2019–2025), the toolkit's demo person
// (demo/make_demo.py). Her photos come from the demo's Google Takeout, everything else from the rest of her exports,
// read by the app's own readers into src/data/sample-life.json (scripts/make_sample.ts).

import type { PhotoRecord } from './life.ts';
import type { Towns } from './places.ts';
import { dayOf, FileLife, lifeFromJson } from './readers.ts';
import { decode } from './text.ts';
import { listZip, readZipEntry } from './zip.ts';

export const SAMPLE_PERSON = 'Mira Novak';

type Kept = [string, string, number | null, number | null, string | null];
type SampleJson = { photos: Kept[]; files: unknown };

/** Her photos (Takeout's .json next to each one dates and places it) and what her other files say, as JSON. */
export async function sampleJson(takeout: Uint8Array, files: unknown, towns: Towns): Promise<string> {
  const source = { size: takeout.length, read: async (offset: number, length: number) => takeout.subarray(offset, offset + length) };
  const entries = await listZip(source);
  const names = new Set(entries.map((e) => e.name));
  const photos: Kept[] = [];
  for (const entry of [...entries].sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (!entry.name.endsWith('.jpg') || !names.has(`${entry.name}.json`)) continue;
    const sidecar = JSON.parse(decode(await readZipEntry(source, entries.find((e) => e.name === `${entry.name}.json`)!)));
    const day = dayOf(sidecar.photoTakenTime?.timestamp);
    const { latitude: lat = null, longitude: lon = null } = sidecar.geoData ?? {};
    if (day) photos.push([`sample-${photos.length}`, day, lat, lon, towns.placeName(lat, lon)]);
  }
  return `${JSON.stringify({ photos, files } satisfies SampleJson)}\n`;
}

export function sampleFromJson(json: unknown): { photos: PhotoRecord[]; files: FileLife } {
  const data = json as SampleJson;
  return {
    photos: data.photos.map(([id, day, lat, lon, place]) => ({ id, day, lat, lon, place })),
    files: lifeFromJson(data.files),
  };
}
