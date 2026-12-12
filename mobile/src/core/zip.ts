// Reading files out of a zip without loading the whole zip. A zip lists its files at the end, and each file can be read
// on its own, so a 5 GB Google Takeout costs only the few text files Selfkeeper reads. Zips over 4 GB, or with more than
// 65,535 files (ZIP64), work too. The phone and the tests give it a different way to read bytes (ZipSource).

import { inflateSync } from 'fflate';

/** Bytes at a position: the phone reads them from a file handle, the tests from Node's. */
export type ZipSource = { size: number; read(offset: number, length: number): Promise<Uint8Array> };

export type ZipEntry = {
  name: string;
  method: number;
  compressedSize: number;
  size: number;
  offset: number;
  encrypted: boolean;
};

// The upper half of code page 437, which zips use for names unless they say UTF-8 (as Python's zipfile does).
const CP437 =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀' +
  'αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0';

function u16(b: Uint8Array, o: number): number {
  return b[o] | (b[o + 1] << 8);
}
function u32(b: Uint8Array, o: number): number {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + b[o + 3] * 0x1000000;
}
function u64(b: Uint8Array, o: number): number {
  return u32(b, o) + u32(b, o + 4) * 0x100000000;
}
function signature(b: Uint8Array, o: number, sig: number): boolean {
  return o >= 0 && o + 4 <= b.length && u32(b, o) === sig;
}

/** Strict UTF-8, or null if the bytes aren't UTF-8. */
export function utf8OrNull(bytes: Uint8Array): string | null {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const a = bytes[i];
    let cp: number;
    let n: number;
    if (a < 0x80) {
      cp = a;
      n = 1;
    } else if (a >= 0xc2 && a < 0xe0) {
      cp = a & 0x1f;
      n = 2;
    } else if (a >= 0xe0 && a < 0xf0) {
      cp = a & 0x0f;
      n = 3;
    } else if (a >= 0xf0 && a < 0xf5) {
      cp = a & 0x07;
      n = 4;
    } else return null;
    if (i + n > bytes.length) return null;
    for (let k = 1; k < n; k++) {
      const c = bytes[i + k];
      if ((c & 0xc0) !== 0x80) return null;
      cp = (cp << 6) | (c & 0x3f);
    }
    if ((n === 3 && (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff))) || (n === 4 && (cp < 0x10000 || cp > 0x10ffff))) return null;
    out += String.fromCodePoint(cp);
    i += n;
  }
  return out;
}

function decodeName(bytes: Uint8Array, utf8: boolean): string {
  if (utf8) return utf8OrNull(bytes) ?? Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  let out = '';
  for (const b of bytes) out += b < 0x80 ? String.fromCharCode(b) : CP437[b - 0x80];
  return out;
}

/** The files in a zip, in the order the zip lists them. */
export async function listZip(source: ZipSource): Promise<ZipEntry[]> {
  const tailLength = Math.min(source.size, 22 + 65535 + 20);
  const tailStart = source.size - tailLength;
  const tail = await source.read(tailStart, tailLength);
  let end = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (signature(tail, i, 0x06054b50)) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('This isn’t a zip file, or it’s damaged.');
  let count = u16(tail, end + 10);
  let directorySize = u32(tail, end + 12);
  let directoryOffset = u32(tail, end + 16);
  if (count === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) {
    const locator = end - 20;
    if (signature(tail, locator, 0x07064b50)) {
      const record = await source.read(u64(tail, locator + 8), 56);
      if (!signature(record, 0, 0x06064b50)) throw new Error('This zip is damaged.');
      count = u64(record, 32);
      directorySize = u64(record, 40);
      directoryOffset = u64(record, 48);
    }
  }
  const directory = await source.read(directoryOffset, directorySize);
  const entries: ZipEntry[] = [];
  let p = 0;
  for (let n = 0; n < count && signature(directory, p, 0x02014b50); n++) {
    const flags = u16(directory, p + 8);
    const method = u16(directory, p + 10);
    let compressedSize = u32(directory, p + 20);
    let size = u32(directory, p + 24);
    const nameLength = u16(directory, p + 28);
    const extraLength = u16(directory, p + 30);
    const commentLength = u16(directory, p + 32);
    let offset = u32(directory, p + 42);
    const name = decodeName(directory.subarray(p + 46, p + 46 + nameLength), (flags & 0x800) !== 0);
    // ZIP64: the real sizes and offset are in an extra field, for each one that didn't fit
    let e = p + 46 + nameLength;
    const extraEnd = e + extraLength;
    while (e + 4 <= extraEnd) {
      const id = u16(directory, e);
      const length = u16(directory, e + 2);
      if (id === 0x0001) {
        let q = e + 4;
        if (size === 0xffffffff) {
          size = u64(directory, q);
          q += 8;
        }
        if (compressedSize === 0xffffffff) {
          compressedSize = u64(directory, q);
          q += 8;
        }
        if (offset === 0xffffffff) offset = u64(directory, q);
      }
      e += 4 + length;
    }
    entries.push({ name, method, compressedSize, size, offset, encrypted: (flags & 1) !== 0 });
    p = extraEnd + commentLength;
  }
  return entries;
}

/** One file's bytes. */
export async function readZipEntry(source: ZipSource, entry: ZipEntry): Promise<Uint8Array> {
  if (entry.encrypted) throw new Error('This file in the zip is locked with a password.');
  const header = await source.read(entry.offset, 30);
  if (!signature(header, 0, 0x04034b50)) throw new Error('This zip is damaged.');
  const start = entry.offset + 30 + u16(header, 26) + u16(header, 28);
  const data = await source.read(start, entry.compressedSize);
  if (entry.method === 0) return data;
  if (entry.method === 8) return inflateSync(data, { out: new Uint8Array(entry.size) });
  throw new Error('This zip uses a kind of compression Selfkeeper can’t read.');
}
