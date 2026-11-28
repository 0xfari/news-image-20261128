// news-image-20261128 v2 — delivery program (Node 22, stdlib only).
// The cover art ships in this folder as entry.png; this program only
// carries those bytes into the grader's output folder and proves the
// copy landed whole. It draws nothing, fetches nothing, reads no
// environment value except MAKEFUN_OUTPUT_DIR (the documented local
// stand-in for /output). The v2 cover shows the Kunar school blast
// at its confirmed toll — 10 killed, 110 wounded, mostly children.
//
// Run it locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';

const COVER_NAME = 'entry.png';
const MAX_BYTES = 1024 * 1024;
const DEFAULT_OUT_DIR = '/output';

function pickOutDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv !== undefined && fromEnv !== '') return fromEnv;
  return DEFAULT_OUT_DIR;
}

function coverPath(): string {
  return path.join(path.dirname(new URL(import.meta.url).pathname), COVER_NAME);
}

function sha256Of(file: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function deliver(): void {
  const src = coverPath();
  const info = fs.statSync(src);
  if (info.isDirectory()) throw new Error(`${COVER_NAME} is a folder, not the cover image`);
  if (info.size === 0) throw new Error(`${COVER_NAME} is empty`);
  if (info.size > MAX_BYTES) {
    throw new Error(`${COVER_NAME} is ${info.size} bytes, over the 1 MiB gate limit`);
  }
  const outDir = pickOutDir();
  fs.mkdirSync(outDir, { recursive: true });
  const dst = path.join(outDir, COVER_NAME);
  fs.copyFileSync(src, dst);
  const before = sha256Of(src);
  const after = sha256Of(dst);
  if (before !== after) {
    throw new Error(`copy mismatch: ${COVER_NAME} ${before} != ${after}`);
  }
  console.log(`${COVER_NAME}: ${info.size} bytes -> ${dst} (sha256 ${before})`);
}

deliver();
