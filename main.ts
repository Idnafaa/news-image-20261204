// news-image-20261204: a newspaper front page for Friday, 4 December 2026.
// The entry is the image itself; this program copies entry.png into the
// grader's output directory and warns first if the image is already past
// the gate (1 MiB, 1024x1024).
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, existsSync, openSync, closeSync, readSync, fstatSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const IMAGE = join(DIR, 'entry.png');
const DEST = join(process.env.MAKEFUN_OUTPUT_DIR ?? '/output', 'entry.png');
const BYTE_CAP = 1048576;
const SIDE_CAP = 1024;

function readPngSize(buf: Buffer): { w: number; h: number } | null {
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24 || !magic.every((v, i) => buf[i] === v)) return null;
  if (buf.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

function readJpegSize(buf: Buffer): { w: number; h: number } | null {
  if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= buf.length && buf[at] === 0xff) {
    const m = buf[at + 1]!;
    if (m === 0xff) { at += 1; continue; }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { at += 2; continue; }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { w: buf.readUInt16BE(at + 7), h: buf.readUInt16BE(at + 5) };
    }
    if (m === 0xd9 || m === 0xda) return null;
    at += 2 + buf.readUInt16BE(at + 2);
  }
  return null;
}

function gateWarnings(): string[] {
  if (!existsSync(IMAGE)) return ['entry.png is missing from the repository'];
  const fd = openSync(IMAGE, 'r');
  let total = 0;
  let head = Buffer.alloc(0);
  try {
    total = fstatSync(fd).size;
    const piece = Buffer.alloc(Math.min(total, 4 * 1024 * 1024));
    head = piece.subarray(0, readSync(fd, piece, 0, piece.length, 0));
  } finally {
    closeSync(fd);
  }
  const warns: string[] = [];
  if (total > BYTE_CAP) warns.push(`entry.png is ${total.toLocaleString('en-US')} bytes (max ${BYTE_CAP.toLocaleString('en-US')})`);
  const dims = readPngSize(head) ?? readJpegSize(head);
  if (dims === null) warns.push('entry.png is neither a PNG nor a JPEG');
  else if (dims.w > SIDE_CAP || dims.h > SIDE_CAP) warns.push(`entry.png is ${dims.w}x${dims.h} px (max ${SIDE_CAP}x${SIDE_CAP})`);
  return warns;
}

for (const w of gateWarnings()) console.error(`gate: ${w}`);
copyFileSync(IMAGE, DEST);
console.log(`copied entry.png to ${DEST}`);
