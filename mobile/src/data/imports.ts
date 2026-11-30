// Downloads someone adds from the Files app. Lifekeeper keeps a copy of the text parts it reads (chats, posts, lists),
// never the photos or videos, so it can read everything again when it gets better, without asking for the files again.
// A big zip is never loaded whole: only the files inside that Lifekeeper reads are taken out of it.

import { Directory, File, Paths } from 'expo-file-system';

import { bump, kept, suffixOf, wanted, type Counter, type ExportFile } from '../core/readers.ts';
import { listZip, readZipEntry, type ZipSource } from '../core/zip.ts';
import { load, save } from './store';

export type Download = {
  id: string;
  /** the file's name, as it arrived ("instagram-mira-2025-09-01.zip") */
  label: string;
  added: string;
  files: { name: string; stored: string; size: number }[];
  /** what was left out, and why */
  left: [string, number][];
};

const TOO_BIG = 150 * 1024 * 1024; // a single file bigger than this is read on a computer

function folder(): Directory {
  return new Directory(Paths.document, 'lifekeeper', 'downloads');
}

export async function loadDownloads(): Promise<Download[]> {
  return load<Download[]>('downloads', []);
}

/** The system's picker, for one or more files from Files, iCloud Drive or another app's folder. */
export async function pickDownloads(): Promise<File[]> {
  const picked = await File.pickFileAsync({ multipleFiles: true });
  return picked.canceled ? [] : picked.result;
}

function fileSource(file: File): { source: ZipSource; close: () => void } {
  const handle = file.open();
  return {
    source: {
      size: handle.size ?? file.size,
      read: async (offset, length) => {
        handle.offset = offset;
        return handle.readBytes(length);
      },
    },
    close: () => handle.close(),
  };
}

/** Takes in one picked file: the text parts of a zip, or the file itself if Lifekeeper reads it. */
export async function addDownload(
  file: File,
  existing: Download[],
  progress: (done: number, total: number) => void,
): Promise<Download> {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  let label = file.name;
  for (let n = 2; existing.some((d) => d.label === label); n++) label = `${file.name} (${n})`;
  const dir = new Directory(folder(), id);
  dir.create({ intermediates: true, idempotent: true });
  const left: Counter = new Map();
  const files: Download['files'] = [];
  try {
    if (suffixOf(file.name) === '.zip') {
      const { source, close } = fileSource(file);
      try {
        const entries = (await listZip(source)).filter((e) => !e.name.endsWith('/'));
        let done = 0;
        for (const entry of entries) {
          done += 1;
          if (done % 25 === 0) progress(done, entries.length);
          if (!kept(entry.name, left)) continue;
          if (!wanted(entry.name)) {
            bump(left, 'photos, videos and other files Lifekeeper doesn’t read');
            continue;
          }
          if (entry.size > TOO_BIG) {
            bump(left, 'files too big for the phone (Lifekeeper on a computer reads them)');
            continue;
          }
          const stored = `${files.length}.bin`;
          const out = new File(dir, stored);
          out.create({ overwrite: true });
          await out.write(await readZipEntry(source, entry));
          files.push({ name: `${label}/${entry.name}`, stored, size: entry.size });
        }
        progress(entries.length, entries.length);
      } finally {
        close();
      }
    } else if (wanted(file.name)) {
      if (file.size > TOO_BIG) bump(left, 'files too big for the phone (Lifekeeper on a computer reads them)');
      else {
        await file.copy(new File(dir, '0.bin'));
        files.push({ name: label, stored: '0.bin', size: file.size });
      }
    } else {
      bump(left, 'photos, videos and other files Lifekeeper doesn’t read');
    }
  } catch (error) {
    dir.delete();
    throw error;
  }
  try {
    file.delete(); // the picker's temporary copy; the original stays where it was
  } catch {
    // it wasn't a copy, or it's already gone
  }
  return { id, label, added: new Date().toISOString().slice(0, 10), files, left: [...left] };
}

export async function saveDownloads(downloads: Download[]): Promise<void> {
  await save('downloads', downloads);
}

export function forgetDownload(download: Download): void {
  const dir = new Directory(folder(), download.id);
  if (dir.exists) dir.delete();
}

/** Python sorts paths part by part ("a/b" before "a-b/c"); the files are read in that order, as on a computer. */
function byParts(a: string, b: string): number {
  const x = a.split('/');
  const y = b.split('/');
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return x.length - y.length;
}

/** Every kept file of every download, ready for readFiles. */
export function downloadFiles(downloads: Download[]): ExportFile[] {
  return downloads
    .flatMap((d) => d.files.map((f) => ({ name: f.name, read: () => new File(folder(), d.id, f.stored).bytes() })))
    .sort((a, b) => byParts(a.name, b.name));
}
