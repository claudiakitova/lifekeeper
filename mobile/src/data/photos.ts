// Reading the photo library: for each photo, the day it was taken and where, if the phone knew.
// Only these facts are kept. Pictures are never copied, changed or sent anywhere.

import * as MediaLibrary from 'expo-media-library/legacy';
import { Platform } from 'react-native';

import { localDay, photoDay } from '../core/dates.ts';
import type { PhotoRecord } from '../core/life.ts';
import type { Towns } from '../core/places.ts';

export type Access = 'all' | 'limited' | 'none' | 'not asked';

export const canReadPhotos = Platform.OS !== 'web';

function access(response: MediaLibrary.PermissionResponse): Access {
  if (response.granted) return response.accessPrivileges === 'limited' ? 'limited' : 'all';
  return response.canAskAgain && response.status === 'undetermined' ? 'not asked' : 'none';
}

export async function photoAccess(): Promise<Access> {
  if (!canReadPhotos) return 'none';
  return access(await MediaLibrary.getPermissionsAsync(false, ['photo']));
}

export async function askForPhotos(): Promise<Access> {
  if (!canReadPhotos) return 'none';
  return access(await MediaLibrary.requestPermissionsAsync(false, ['photo']));
}

/** On iPhone, with "limited" access: the system's picker to add or remove photos. */
export async function choosePhotos(): Promise<void> {
  if (canReadPhotos) await MediaLibrary.presentPermissionsPickerAsync(['photo']);
}

const SKIP = new Set(['screenshot', 'screenRecording']); // not moments of a life

/** Every photo, oldest first, a thousand at a time. progress(done, total) after each thousand. */
export async function readPhotos(towns: Towns, progress: (done: number, total: number) => void): Promise<PhotoRecord[]> {
  const records: PhotoRecord[] = [];
  const named = new Map<string, string | null>(); // the same spot is named once
  let after: string | undefined;
  let done = 0;
  for (;;) {
    const page = await MediaLibrary.getAssetsAsync({
      first: 1000,
      after,
      mediaType: MediaLibrary.MediaType.photo,
      sortBy: [[MediaLibrary.SortBy.creationTime, true]],
    });
    for (const asset of page.assets) {
      done += 1;
      if (asset.mediaSubtypes?.some((kind) => SKIP.has(kind))) continue;
      const day = asset.creationTime ? photoDay(localDay(asset.creationTime)) : null;
      if (!day) continue; // a photo without a real date can't go on a timeline
      const lat = asset.location?.latitude ?? null;
      const lon = asset.location?.longitude ?? null;
      let place: string | null = null;
      if (lat !== null && lon !== null) {
        const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
        if (!named.has(key)) named.set(key, towns.placeName(lat, lon));
        place = named.get(key) ?? null;
      }
      records.push({ id: asset.id, day, lat, lon, place });
    }
    progress(done, page.totalCount);
    if (!page.hasNextPage || !page.assets.length) break;
    after = page.endCursor;
  }
  return records;
}

/** How many photos there are and which is newest: if neither changed, there's nothing new to read. */
export async function libraryFingerprint(): Promise<string> {
  const page = await MediaLibrary.getAssetsAsync({
    first: 1,
    mediaType: MediaLibrary.MediaType.photo,
    sortBy: [[MediaLibrary.SortBy.creationTime, false]],
  });
  const newest = page.assets[0];
  return `${page.totalCount}:${newest?.id ?? ''}:${newest?.modificationTime ?? ''}`;
}

/** What expo-image needs to show a photo from the library. */
export function photoUri(id: string): string {
  return id.startsWith('ph://') ? id : `ph://${id}`;
}
