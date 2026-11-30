// What the app keeps, as small JSON files in its own folder on the phone. Nothing is sent anywhere.
// Each save writes a new file and then puts it in place, so a phone that dies mid-save keeps the old one.

import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const web = Platform.OS === 'web'; // only for looking at the screens in a browser: kept in the browser

function folder(): Directory {
  return new Directory(Paths.document, 'lifekeeper');
}

export async function load<T>(name: string, fallback: T): Promise<T> {
  try {
    if (web) {
      const text = globalThis.localStorage?.getItem(`lifekeeper.${name}`);
      return text ? (JSON.parse(text) as T) : fallback;
    }
    const file = new File(folder(), `${name}.json`);
    return file.exists ? (JSON.parse(await file.text()) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function save(name: string, value: unknown): Promise<void> {
  const text = JSON.stringify(value);
  if (web) {
    try {
      globalThis.localStorage?.setItem(`lifekeeper.${name}`, text);
    } catch {
      // a private window: the screens still work, nothing is kept
    }
    return;
  }
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const next = new File(dir, `${name}.next.json`);
  next.create({ overwrite: true });
  await next.write(text);
  await next.move(new File(dir, `${name}.json`), { overwrite: true });
}

/** "Start again": everything the app kept is deleted. Photos in the library are never touched. */
export async function forgetEverything(): Promise<void> {
  if (web) {
    try {
      for (const key of Object.keys(globalThis.localStorage ?? {})) {
        if (key.startsWith('lifekeeper.')) globalThis.localStorage.removeItem(key);
      }
    } catch {
      // nothing was kept
    }
    return;
  }
  const dir = folder();
  if (dir.exists) dir.delete();
}
