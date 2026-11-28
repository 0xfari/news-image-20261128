// news-image-20261128 v2 — delivery program (Node 22, stdlib only).
// The cover art for Saturday 28 November 2026 ships in this folder
// as entry.png. This program copies those bytes into the grader's
// output folder and proves the copy landed whole by comparing
// SHA-256 digests before and after. It draws nothing, fetches
// nothing, and reads no environment value except MAKEFUN_OUTPUT_DIR,
// the documented local stand-in for /output. The v2 cover shows the
// Kunar school blast at its confirmed toll: 10 killed, 110 wounded,
// most of them children.
//
// Run it locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COVER = 'entry.png';
const MAX_BYTES = 1024 * 1024; // 1 MiB gate
const FALLBACK_OUT_DIR = '/output';

function resolveOutDir(): string {
  const env = process.env.MAKEFUN_OUTPUT_DIR;
  if (env !== undefined && env !== '') return env;
  return FALLBACK_OUT_DIR;
}

function digest(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

function run(): void {
  const src = join(dirname(fileURLToPath(import.meta.url)), COVER);
  const info = statSync(src);
  if (info.isDirectory()) {
    throw new Error(`expected a file, found a directory: ${COVER}`);
  }
  if (info.size === 0) throw new Error(`${COVER} has no bytes in it`);
  if (info.size > MAX_BYTES) {
    throw new Error(
      `${COVER} is ${info.size} bytes, past the 1 MiB gate of ${MAX_BYTES}`,
    );
  }
  const dir = resolveOutDir();
  mkdirSync(dir, { recursive: true });
  const dst = join(dir, COVER);
  copyFileSync(src, dst);
  const before = digest(src);
  const after = digest(dst);
  if (before !== after) {
    throw new Error(`copy mismatch on ${COVER}: ${before} != ${after}`);
  }
  console.log(`delivered ${COVER} (${info.size} bytes, sha256 ${before}) -> ${dst}`);
}

run();
