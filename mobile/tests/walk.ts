// A folder of exports as the toolkit walks it (lifekeeper.py: entries): files in Python's path order, zips opened,
// program, cache and hidden folders and the made-up sample data left out. The tests feed the result to readFiles.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { bump, kept, SAMPLE_MARKER, suffixOf, type Counter, type ExportFile } from '../src/core/readers.ts';
import { listZip, readZipEntry, type ZipSource } from '../src/core/zip.ts';

export function bufferSource(bytes: Uint8Array): ZipSource {
  return { size: bytes.length, read: async (offset, length) => bytes.subarray(offset, offset + length) };
}

/** Every file under a folder on disk: relative path → bytes. */
export function folderFiles(where: string | URL): Map<string, Uint8Array> {
  const root = where instanceof URL ? fileURLToPath(where) : where; // a file: link becomes a path on every system
  const out = new Map<string, Uint8Array>();
  const walk = (dir: string, prefix: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const rel = prefix ? `${prefix}/${name}` : name;
      if (statSync(full).isDirectory()) walk(full, rel);
      else out.set(rel, new Uint8Array(readFileSync(full)));
    }
  };
  walk(root, '');
  return out;
}

/** Python sorts paths part by part ("a/b" before "a-b/c"), not as plain text. */
function byParts(a: string, b: string): number {
  const x = a.split('/');
  const y = b.split('/');
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return x.length - y.length;
}

/** The files the toolkit would read, named "exports/…" as it names them by their full path. */
export async function exportEntries(files: Map<string, Uint8Array>, skipped: Counter): Promise<ExportFile[]> {
  const paths = [...files.keys()].sort(byParts);
  const samples = paths
    .filter((path) => path.split('/').pop() === SAMPLE_MARKER && path.includes('/'))
    .map((path) => path.slice(0, path.lastIndexOf('/') + 1));
  const out: ExportFile[] = [];
  for (const path of paths) {
    if (path.split('/').pop() === SAMPLE_MARKER || !kept(path, skipped)) continue;
    if (samples.some((folder) => path.startsWith(folder))) {
      bump(skipped, 'files of the made-up sample data');
      continue;
    }
    const bytes = files.get(path) as Uint8Array;
    if (suffixOf(path) === '.zip') {
      let entries;
      try {
        entries = await listZip(bufferSource(bytes));
      } catch {
        bump(skipped, 'damaged zip files');
        continue;
      }
      for (const entry of [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
        if (entry.name.endsWith('/') || !kept(entry.name, skipped)) continue;
        out.push({ name: `exports/${path}/${entry.name}`, read: () => readZipEntry(bufferSource(bytes), entry) });
      }
    } else {
      out.push({ name: `exports/${path}`, read: () => bytes });
    }
  }
  return out;
}
