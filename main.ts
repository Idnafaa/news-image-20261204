// news-image-20261204 entry: a static newspaper front page for Friday,
// 4 December 2026. The program just copies the rendered image into the
// grader's output directory; the image is the whole entry.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The gate (1 MiB, 1024x1024) is enforced by the harness, but this file
// prints a warning first when entry.png is already past either limit.

import { copyFileSync, existsSync, fstatSync, openSync, closeSync, readSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const IMAGE = join(HERE, 'entry.png');
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_BYTES = 1048576;
const MAX_SIDE = 1024;

function pngDimensions(buf: Buffer): { w: number; h: number } | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24 || !sig.every((v, i) => buf[i] === v)) return null;
  if (buf.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

function jpegDimensions(buf: Buffer): { w: number; h: number } | null {
  if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= buf.length && buf[at] === 0xff) {
    const marker = buf[at + 1]!;
    if (marker === 0xff) { at += 1; continue; }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { at += 2; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { w: buf.readUInt16BE(at + 7), h: buf.readUInt16BE(at + 5) };
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    at += 2 + buf.readUInt16BE(at + 2);
  }
  return null;
}

function gateProblems(): string[] {
  if (!existsSync(IMAGE)) return ['entry.png is missing from the repository'];
  const fd = openSync(IMAGE, 'r');
  let bytes = 0;
  let head = Buffer.alloc(0);
  try {
    bytes = fstatSync(fd).size;
    const chunk = Buffer.alloc(Math.min(bytes, 4 * 1024 * 1024));
    head = chunk.subarray(0, readSync(fd, chunk, 0, chunk.length, 0));
  } finally {
    closeSync(fd);
  }
  const problems: string[] = [];
  if (bytes > MAX_BYTES) problems.push(`entry.png is ${bytes.toLocaleString('en-US')} bytes (max ${MAX_BYTES.toLocaleString('en-US')})`);
  const dims = pngDimensions(head) ?? jpegDimensions(head);
  if (dims === null) problems.push('entry.png is neither a PNG nor a JPEG');
  else if (dims.w > MAX_SIDE || dims.h > MAX_SIDE) problems.push(`entry.png is ${dims.w}x${dims.h} px (max ${MAX_SIDE}x${MAX_SIDE})`);
  return problems;
}

const problems = gateProblems();
for (const p of problems) console.error(`gate: ${p}`);
copyFileSync(IMAGE, join(OUT_DIR, 'entry.png'));
console.log(`copied entry.png to ${join(OUT_DIR, 'entry.png')}`);
