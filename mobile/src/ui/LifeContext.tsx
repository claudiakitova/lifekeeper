// Everything the screens share: the photos that were read, the downloads and what they say, notes, homes, the
// checklist, and the life made from all of them.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { localDay } from '../core/dates.ts';
import { buildLife, type Home, type Life, type Note, type PhotoRecord } from '../core/life.ts';
import type { Towns } from '../core/places.ts';
import { bump, FileLife, lifeFromJson, lifeToJson, readFiles } from '../core/readers.ts';
import { sampleFromJson } from '../core/sample.ts';
import type { SourceState } from '../core/sources.ts';
import type { File } from 'expo-file-system';

import { isLifeFile, type ComputerLink } from '../core/link.ts';
import {
  addDownload,
  downloadFiles,
  fetchFromComputer,
  forgetDownload,
  forgetFetched,
  loadDownloads,
  pickDownloads,
  saveDownloads,
  type Download,
} from '../data/imports';
import { askForPhotos, canReadPhotos, libraryFingerprint, photoAccess, readPhotos, type Access } from '../data/photos';
import { forgetEverything, load, save } from '../data/store';
import { loadTowns } from '../data/towns';
import { setLook, type Look } from './theme';

type Mode = 'loading' | 'welcome' | 'reading' | 'ready';
type Source = 'mine' | 'sample';
type Settings = { source: Source | null; photos: boolean; me: string[]; library?: string };
/** How the app looks, kept apart from the life so Start again doesn't change it. */
type Prefs = { look: Look; newestFirst: boolean };
/** A photo as it's kept on the phone: [id, day, lat, lon, place]. */
type Kept = [string, string, number | null, number | null, string | null];

type Value = {
  mode: Mode;
  source: Source | null;
  usesPhotos: boolean;
  access: Access;
  progress: { done: number; total: number } | null;
  importing: { label: string; done: number; total: number } | null;
  life: Life | null;
  towns: Towns | null;
  /** today, by this phone's clock: checked again whenever the app comes back */
  today: string;
  photos: Map<string, PhotoRecord>;
  notes: Note[];
  homes: Home[];
  downloads: Download[];
  me: string[];
  checklist: Record<string, SourceState>;
  problem: string | null;
  canReadPhotos: boolean;
  canAddFiles: boolean;
  look: Look;
  /** years on My life: the latest at the top, or the first */
  newestFirst: boolean;
  changePrefs: (change: Partial<Prefs>) => void;
  startWithPhotos: () => Promise<void>;
  startWithDownloads: () => Promise<void>;
  startWithSample: () => Promise<void>;
  readAgain: () => Promise<void>;
  addDownloads: () => Promise<string | null>;
  /** The file from Send to my phone on a computer: null when it's in, or what went wrong. */
  addFromComputer: (link: ComputerLink) => Promise<string | null>;
  removeDownload: (id: string) => Promise<void>;
  setMe: (names: string[]) => Promise<void>;
  saveNote: (note: Note) => void;
  deleteNote: (id: string) => void;
  saveHome: (home: Home) => void;
  deleteHome: (id: string) => void;
  mark: (id: string, state: SourceState | null) => void;
  startAgain: () => Promise<void>;
};

const LifeContext = createContext<Value | null>(null);

export function useLife(): Value {
  const value = useContext(LifeContext);
  if (!value) throw new Error('useLife outside LifeProvider');
  return value;
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

const NO_PHOTOS: PhotoRecord[] = [];
const SAMPLE = sampleFromJson(require('../data/sample-life.json'));

export function LifeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('loading');
  const [settings, setSettings] = useState<Settings>({ source: null, photos: false, me: [] });
  const [access, setAccess] = useState<Access>('not asked');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [importing, setImporting] = useState<{ label: string; done: number; total: number } | null>(null);
  const [towns, setTowns] = useState<Towns | null>(null);
  const [photoList, setPhotoList] = useState<PhotoRecord[]>([]);
  const [files, setFiles] = useState<FileLife>(() => new FileLife());
  const [downloads, setDownloads] = useState<Download[]>([]);
  const [myNotes, setMyNotes] = useState<Note[]>([]);
  const [myHomes, setMyHomes] = useState<Home[]>([]);
  const [checklist, setChecklist] = useState<Record<string, SourceState>>({});
  const [problem, setProblem] = useState<string | null>(null);
  // The made-up life's notes and homes can be changed to try things out, but are never saved.
  const [sampleNotes, setSampleNotes] = useState<Note[]>([]);
  const [sampleHomes, setSampleHomes] = useState<Home[]>([]);
  const reading = useRef(false);
  const [today, setToday] = useState(() => localDay(Date.now()));
  const [prefs, setPrefs] = useState<Prefs>({ look: 'phone', newestFirst: false }); // oldest first, like Claudia's timeline
  const prefsNow = useRef(prefs);

  const changePrefs = useCallback((change: Partial<Prefs>) => {
    const next = { ...prefsNow.current, ...change };
    prefsNow.current = next;
    setPrefs(next);
    if (change.look) setLook(change.look);
    void save('prefs', next);
  }, []);

  const keepSettings = useCallback(async (next: Settings) => {
    setSettings(next);
    await save('settings', next);
  }, []);

  /** Reads the photo library: all of it the first time (shown), then again only if something changed. */
  const read = useCallback(
    async (shown: boolean, now: Settings) => {
      if (reading.current) return;
      reading.current = true;
      try {
        const list = await loadTowns();
        setTowns(list);
        const fingerprint = await libraryFingerprint();
        if (!shown && fingerprint === now.library) return; // nothing new since last time
        if (shown) {
          setMode('reading');
          setProgress({ done: 0, total: 0 });
        }
        const records = await readPhotos(list, (done, total) => shown && setProgress({ done, total }));
        setPhotoList(records);
        await save('photos', records.map((p): Kept => [p.id, p.day, p.lat ?? null, p.lon ?? null, p.place ?? null]));
        await keepSettings({ ...now, library: fingerprint });
        setMode('ready');
        setProblem(null);
      } catch (error) {
        setProblem(`Your photos couldn't be read. ${error instanceof Error ? error.message : ''}`.trim());
        setMode((m) => (m === 'reading' ? 'ready' : m));
      } finally {
        reading.current = false;
        setProgress(null);
      }
    },
    [keepSettings],
  );

  /** Reads every kept download again, all together, as a computer reads a folder of exports. */
  const readDownloads = useCallback(async (list: Download[], me: string[]) => {
    const t = await loadTowns();
    const life = await readFiles(downloadFiles(list), me, t);
    for (const d of list) for (const [why, n] of d.left) bump(life.skipped, why, n);
    setFiles(life);
    await save('files-life', lifeToJson(life));
    return life;
  }, []);

  // Start: what was kept from last time shows at once; the library is checked again quietly for new photos.
  useEffect(() => {
    (async () => {
      const [raw, kept, notes, homes, marks, list, cached, looks] = await Promise.all([
        load<{ source?: string | null; photos?: boolean; me?: string[]; library?: string }>('settings', {}),
        load<Kept[]>('photos', []),
        load<Note[]>('notes', []),
        load<Home[]>('homes', []),
        load<Record<string, SourceState>>('checklist', {}),
        loadDownloads(),
        load<unknown>('files-life', null),
        load<Partial<Prefs>>('prefs', {}),
      ]);
      const chosen: Prefs = {
        look: looks.look === 'dark' || looks.look === 'light' ? looks.look : 'phone',
        newestFirst: looks.newestFirst === true,
      };
      prefsNow.current = chosen;
      setPrefs(chosen);
      setLook(chosen.look);
      // the first version kept { source: 'photos' }
      const now: Settings =
        raw.source === 'photos'
          ? { source: 'mine', photos: true, me: [], library: raw.library }
          : {
              source: raw.source === 'mine' || raw.source === 'sample' ? raw.source : null,
              photos: !!raw.photos,
              me: raw.me ?? [],
              library: raw.library,
            };
      setSettings(now);
      setMyNotes(notes);
      setMyHomes(homes);
      setChecklist(marks);
      setDownloads(list);
      const t = await loadTowns();
      setTowns(t);
      if (cached) setFiles(lifeFromJson(cached));
      else if (list.length) await readDownloads(list, now.me);
      const allowed = await photoAccess().catch((): Access => 'not asked');
      setAccess(allowed);
      if (now.source === 'mine') {
        if (now.photos && (allowed === 'all' || allowed === 'limited')) {
          setPhotoList(kept.map(([id, day, lat, lon, place]) => ({ id, day, lat, lon, place })));
          setMode('ready');
          read(kept.length === 0, now);
        } else setMode('ready');
      } else if (now.source === 'sample') setMode('ready');
      else setMode('welcome');
    })().catch((error) => {
      setProblem(String(error));
      setMode('welcome');
    });
  }, [read, readDownloads]);

  // Coming back to the app (after taking photos, or changing access in Settings): check for new photos.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (state) => {
      if (state === 'active') setToday(localDay(Date.now()));
      if (state !== 'active' || settings.source !== 'mine' || !settings.photos) return;
      const now = await photoAccess();
      setAccess(now);
      if (now === 'all' || now === 'limited') read(false, settings);
    });
    return () => subscription.remove();
  }, [read, settings]);

  const startWithPhotos = useCallback(async () => {
    setProblem(null);
    const now = await askForPhotos();
    setAccess(now);
    if (now !== 'all' && now !== 'limited') return;
    const next: Settings = { ...settings, source: 'mine', photos: true, library: undefined };
    await keepSettings(next);
    await read(true, next);
  }, [keepSettings, read, settings]);

  /** Your own life, from downloads: photos stay in if you allowed them before. */
  const startWithDownloads = useCallback(async () => {
    const next: Settings = { ...settings, source: 'mine' };
    await keepSettings(next);
    setMode('ready');
    const allowed = next.photos ? await photoAccess() : 'none';
    if (allowed === 'all' || allowed === 'limited') {
      const kept = await load<Kept[]>('photos', []);
      setPhotoList(kept.map(([id, day, lat, lon, place]) => ({ id, day, lat, lon, place })));
      read(kept.length === 0, next);
    }
  }, [keepSettings, read, settings]);

  const startWithSample = useCallback(async () => {
    setTowns(await loadTowns());
    setSampleNotes([]);
    setSampleHomes([]);
    await keepSettings({ ...settings, source: 'sample' });
    setMode('ready');
  }, [keepSettings, settings]);

  /** Takes in files: the text parts of each are kept on the phone, then everything is read again together. A newer
   * file from Selfkeeper on a computer replaces the older one, so nothing is counted twice. */
  const addThese = useCallback(async (picked: File[]) => {
    let list = downloads;
    const replaced = picked.some((file) => isLifeFile(file.name)) ? list.filter((d) => d.files.some((f) => isLifeFile(f.name))) : [];
    list = list.filter((d) => !replaced.includes(d));
    const added: Download[] = [];
    try {
      for (const file of picked) {
        setImporting({ label: file.name, done: 0, total: 0 });
        const d = await addDownload(file, list, (done, total) => setImporting({ label: file.name, done, total }));
        list = [...list, d];
        added.push(d);
        setDownloads(list);
        await saveDownloads(list);
      }
      for (const d of replaced) forgetDownload(d); // only once the newer one is safely in
      setImporting({ label: 'everything together', done: 0, total: 0 });
      const before = files.read;
      const life = await readDownloads(list, settings.me);
      const gained = [...life.read].filter(([key, n]) => n > (before.get(key) ?? 0));
      if (!added.some((d) => d.files.length)) return 'Selfkeeper found nothing it reads in that file.';
      return gained.length || replaced.length ? null : 'Selfkeeper kept the file, but found nothing with a date in it yet.';
    } catch (error) {
      return `That file couldn't be read. ${error instanceof Error ? error.message : ''}`.trim();
    } finally {
      setImporting(null);
    }
  }, [downloads, files, readDownloads, settings.me]);

  const addDownloads = useCallback(async () => {
    const picked = await pickDownloads();
    return picked.length ? addThese(picked) : null;
  }, [addThese]);

  const addFromComputer = useCallback(
    async (link: ComputerLink) => {
      setImporting({ label: 'your life from the computer', done: 0, total: 0 });
      let file: File;
      try {
        file = await fetchFromComputer(link.url, link.name);
      } catch {
        setImporting(null);
        forgetFetched();
        return 'Your phone couldn’t reach the computer. Check that both are on the same Wi-Fi and that the computer still shows the code, then try again.';
      }
      try {
        return await addThese([file]);
      } finally {
        forgetFetched();
      }
    },
    [addThese],
  );

  const removeDownload = useCallback(
    async (id: string) => {
      const gone = downloads.find((d) => d.id === id);
      if (gone) forgetDownload(gone);
      const list = downloads.filter((d) => d.id !== id);
      setDownloads(list);
      await saveDownloads(list);
      await readDownloads(list, settings.me);
    },
    [downloads, readDownloads, settings.me],
  );

  const setMe = useCallback(
    async (names: string[]) => {
      const next = { ...settings, me: names.map((n) => n.trim()).filter(Boolean) };
      await keepSettings(next);
      await readDownloads(downloads, next.me);
    },
    [downloads, keepSettings, readDownloads, settings],
  );

  const sample = settings.source === 'sample';
  const usesPhotos = sample || (settings.source === 'mine' && settings.photos);
  const photos = sample ? SAMPLE.photos : usesPhotos ? photoList : NO_PHOTOS;
  const fileLife = sample ? SAMPLE.files : files;
  const notes = sample ? sampleNotes : myNotes;
  const homes = sample ? sampleHomes : myHomes;

  const life = useMemo(
    () => (towns && settings.source ? buildLife(photos, notes, homes, towns, fileLife) : null),
    [towns, settings.source, photos, notes, homes, fileLife],
  );
  const photoMap = useMemo(() => new Map(photos.map((p) => [p.id, p] as const)), [photos]);

  const saveNote = useCallback(
    (note: Note) => {
      const update = (list: Note[]) => [...list.filter((n) => n.id !== note.id), note];
      if (sample) setSampleNotes(update);
      else
        setMyNotes((list) => {
          const next = update(list);
          save('notes', next);
          return next;
        });
    },
    [sample],
  );
  const deleteNote = useCallback(
    (id: string) => {
      if (sample) setSampleNotes((list) => list.filter((n) => n.id !== id));
      else
        setMyNotes((list) => {
          const next = list.filter((n) => n.id !== id);
          save('notes', next);
          return next;
        });
    },
    [sample],
  );
  const saveHome = useCallback(
    (home: Home) => {
      const update = (list: Home[]) => [...list.filter((h) => h.id !== home.id), home];
      if (sample) setSampleHomes(update);
      else
        setMyHomes((list) => {
          const next = update(list);
          save('homes', next);
          return next;
        });
    },
    [sample],
  );
  const deleteHome = useCallback(
    (id: string) => {
      if (sample) setSampleHomes((list) => list.filter((h) => h.id !== id));
      else
        setMyHomes((list) => {
          const next = list.filter((h) => h.id !== id);
          save('homes', next);
          return next;
        });
    },
    [sample],
  );
  const mark = useCallback((id: string, state: SourceState | null) => {
    setChecklist((now) => {
      const next = { ...now };
      if (state) next[id] = state;
      else delete next[id];
      save('checklist', next);
      return next;
    });
  }, []);

  const startAgain = useCallback(async () => {
    await forgetEverything();
    await save('prefs', prefsNow.current);
    setSettings({ source: null, photos: false, me: [] });
    setPhotoList([]);
    setFiles(new FileLife());
    setDownloads([]);
    setMyNotes([]);
    setMyHomes([]);
    setChecklist({});
    setSampleNotes([]);
    setSampleHomes([]);
    setMode('welcome');
  }, []);

  const readAgain = useCallback(() => read(true, settings), [read, settings]);

  const value: Value = {
    mode,
    source: settings.source,
    usesPhotos,
    access,
    progress,
    importing,
    life,
    towns,
    today,
    photos: photoMap,
    notes,
    homes,
    downloads,
    me: settings.me,
    checklist,
    problem,
    canReadPhotos,
    canAddFiles: Platform.OS !== 'web',
    look: prefs.look,
    newestFirst: prefs.newestFirst,
    changePrefs,
    startWithPhotos,
    startWithDownloads,
    startWithSample,
    readAgain,
    addDownloads,
    addFromComputer,
    removeDownload,
    setMe,
    saveNote,
    deleteNote,
    saveHome,
    deleteHome,
    mark,
    startAgain,
  };
  return <LifeContext.Provider value={value}>{children}</LifeContext.Provider>;
}
