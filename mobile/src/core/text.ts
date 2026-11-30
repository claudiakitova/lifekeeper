// Small text helpers that behave like the Python the toolkit is written in, so the phone reads files the same way:
// UTF-8 with replacement characters, csv.DictReader, str.casefold, str.splitlines, html.unescape, and Meta's broken text.

import { utf8OrNull } from './zip.ts';

/** bytes.decode("utf-8", "replace"); keepMark keeps a leading byte-order mark, as Python's "utf-8" does ("utf-8-sig" drops it). */
export function decode(bytes: Uint8Array, keepMark = false): string {
  const Native = (globalThis as { TextDecoder?: new (label: string, options: { ignoreBOM: boolean }) => { decode(b: Uint8Array): string } })
    .TextDecoder;
  if (Native) {
    try {
      return new Native('utf-8', { ignoreBOM: keepMark }).decode(bytes); // the same rules, much faster
    } catch {
      // fall back to the decoder below
    }
  }
  return decodeSlowly(bytes, keepMark);
}

/** The same as decode, without the phone's built-in decoder. */
export function decodeSlowly(bytes: Uint8Array, keepMark = false): string {
  let out = '';
  let i = 0;
  if (!keepMark && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) i = 3;
  const parts: string[] = [];
  while (i < bytes.length) {
    const a = bytes[i];
    if (a < 0x80) {
      out += String.fromCharCode(a);
      i += 1;
    } else {
      // WHATWG's UTF-8 decoder: each maximal invalid part becomes one U+FFFD, as Python's "replace" does
      let need = 0;
      let cp = 0;
      let lower = 0x80;
      let upper = 0xbf;
      if (a >= 0xc2 && a <= 0xdf) {
        need = 1;
        cp = a & 0x1f;
      } else if (a >= 0xe0 && a <= 0xef) {
        if (a === 0xe0) lower = 0xa0;
        if (a === 0xed) upper = 0x9f;
        need = 2;
        cp = a & 0xf;
      } else if (a >= 0xf0 && a <= 0xf4) {
        if (a === 0xf0) lower = 0x90;
        if (a === 0xf4) upper = 0x8f;
        need = 3;
        cp = a & 0x7;
      } else {
        out += '\ufffd';
        i += 1;
        continue;
      }
      let j = i + 1;
      let ok = true;
      for (let k = 0; k < need; k++, j++) {
        const c = bytes[j];
        if (c === undefined || c < lower || c > upper) {
          ok = false;
          break;
        }
        lower = 0x80;
        upper = 0xbf;
        cp = (cp << 6) | (c & 0x3f);
      }
      if (ok) {
        out += String.fromCodePoint(cp);
        i = j;
      } else {
        out += '\ufffd';
        i = j; // the bytes so far were a valid beginning: one replacement for all of them
      }
    }
    if (out.length > 8192) {
      parts.push(out);
      out = '';
    }
  }
  parts.push(out);
  return parts.join('');
}

/** Meta exports store UTF-8 text as if it were Latin-1 ("ÐŸÑ€Ð¸Ð²ÐµÑ‚" for "Привет"). Undo that when it applies. */
export function readable(text: string): string {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code > 0xff) return text;
    bytes[i] = code;
  }
  return utf8OrNull(bytes) ?? text;
}

/** str.casefold(), close enough for names: "Straße" and "STRASSE" match, and so do the two Greek sigmas. */
export function casefold(text: string): string {
  return text.toLowerCase().replace(/ß/g, 'ss').replace(/ς/g, 'σ');
}

/** str.splitlines(): every kind of line break Python knows. */
export function splitLines(text: string): string[] {
  const lines = text.split(/\r\n|[\n\r\v\f\x1c\x1d\x1e\x85\u2028\u2029]/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** " ".join(text.split()): runs of whitespace become one space, none at the ends. */
export function squash(text: string): string {
  return text.split(/\s+/).filter(Boolean).join(' ');
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

/** html.unescape for what posts contain: &amp; &lt; &gt; &quot; &apos; &nbsp; and numbers. */
export function unescapeHtml(text: string): string {
  return text.replace(/&(#\d+|#[xX][0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, name: string) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name] ?? whole;
  });
}

/** csv.reader with Python's default dialect: commas, double quotes, "" inside quotes, any line ending. */
export function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let state: 'start' | 'field' | 'quoted' | 'quote' = 'start';
  let started = false; // a row has begun
  const endField = () => {
    row.push(field);
    field = '';
  };
  const endRow = () => {
    rows.push(row);
    row = [];
    started = false;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (state === 'quoted') {
      if (ch === '"') state = 'quote';
      else field += ch;
      continue;
    }
    if (state === 'quote') {
      if (ch === '"') {
        field += '"';
        state = 'quoted';
        continue;
      }
      state = 'field'; // text after a closing quote is kept, as Python does
    }
    if (ch === '\r' || ch === '\n') {
      if (started || state !== 'start') {
        endField();
        endRow();
      } else if (!started) rows.push([]); // an empty line is an empty row
      if (ch === '\r' && text[i + 1] === '\n') i++;
      state = 'start';
      continue;
    }
    started = true;
    if (ch === ',') {
      endField();
      state = 'start';
    } else if (ch === '"' && state === 'start') state = 'quoted';
    else {
      field += ch;
      state = 'field';
    }
  }
  if (started || state !== 'start' || field) {
    endField();
    endRow();
  }
  return rows;
}

/** csv.DictReader: the first row names the columns; empty rows are skipped; missing cells are undefined. */
export function csvRecords(text: string): Record<string, string | undefined>[] {
  const rows = csvRows(text);
  let header: string[] | undefined;
  const out: Record<string, string | undefined>[] = [];
  for (const row of rows) {
    if (!header) {
      if (row.length) header = row;
      continue;
    }
    if (!row.length) continue;
    const record: Record<string, string | undefined> = {};
    header.forEach((name, i) => {
      record[name] = i < row.length ? row[i] : undefined; // a repeated column name: the last one wins, as in Python
    });
    out.push(record);
  }
  return out;
}

/** The attributes of each <tag .../> in an XML file (SMS Backup & Restore), with &amp; and the like undone. */
export function* xmlElements(text: string, tag: string): Generator<Record<string, string>> {
  const element = new RegExp(`<${tag}\\s([^>]*?)/?>`, 'g');
  const attribute = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  for (const match of text.matchAll(element)) {
    const found: Record<string, string> = {};
    for (const a of match[1].matchAll(attribute)) found[a[1]] = unescapeHtml(a[3] ?? a[4] ?? '');
    yield found;
  }
}
