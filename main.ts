// news-image-20261128 v4 — delivery program (Node 22, stdlib only).
//
// The Saturday 28 November 2026 cover lives in this folder as
// entry.png. This program ships that exact file into the grader's
// output folder and proves the copy landed whole by hashing both
// sides. It draws nothing, reaches no network, and reads no
// environment value other than MAKEFUN_OUTPUT_DIR, the documented
// local stand-in for /output. The v4 cover rebuilds the hero scene
// so it reads as a blast beside a school at a glance — bigger
// school, fenced explosives depot with a warning triangle, bigger
// blast with a dark smoke plume — and fixes the v3 drone pictogram
// whose rotors stuck out past its gold ring. The toll is the
// corrected one: 10 killed, 110 wounded, most of them children.
//
// Try it locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const COVER = 'entry.png';
const MAX_BYTES = 1024 * 1024; // the 1 MiB gate for a news image
const WANT_W = 1024;
const WANT_H = 1024;
const FALLBACK_OUT = '/output';
const PNG_MAGIC = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

// Read the width/height straight out of the IHDR chunk (bytes 16-23,
// big-endian) so a wrong-sized render fails loudly here instead of
// silently shipping.
function readPngSize(bytes: Buffer): { width: number; height: number } {
  if (bytes.length < 33 || !bytes.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error(`${COVER} is not a readable PNG`);
  }
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function checkSize(bytes: Buffer, where: string): void {
  const { width, height } = readPngSize(bytes);
  if (width !== WANT_W || height !== WANT_H) {
    throw new Error(
      `${COVER} at ${where} is ${width}x${height}, expected ${WANT_W}x${WANT_H}`,
    );
  }
}

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

// The landed copy must hash exactly like the source; anything else
// means the write was cut short or the disk garbled it.
function checkWholeCopy(source: Buffer, landed: Buffer): void {
  const a = sha256(source);
  const b = sha256(landed);
  if (a !== b) {
    throw new Error(`${COVER} did not land whole: ${a} vs ${b}`);
  }
}

function outDir(): string {
  const env = process.env.MAKEFUN_OUTPUT_DIR;
  return env !== undefined && env !== '' ? env : FALLBACK_OUT;
}

async function loadCover(): Promise<{ bytes: Buffer; path: string }> {
  const here = dirname(fileURLToPath(import.meta.url));
  const path = join(here, COVER);
  const info = await stat(path);
  if (info.isDirectory()) {
    throw new Error(`expected ${COVER} to be a file, not a folder`);
  }
  if (info.size === 0) {
    throw new Error(`${COVER} is empty, nothing to deliver`);
  }
  if (info.size > MAX_BYTES) {
    throw new Error(
      `${COVER} is ${info.size} bytes, over the ${MAX_BYTES} byte gate`,
    );
  }
  return { bytes: await readFile(path), path };
}

// Never write the copy on top of the source: if the output dir
// resolves to the folder that holds the cover, refuse loudly
// instead of overwriting the only copy of the entry.
function checkTargetOutsideSource(dir: string, sourcePath: string): void {
  if (dir === dirname(sourcePath)) {
    throw new Error(
      `output dir ${dir} is the source folder — refusing to overwrite ${COVER}`,
    );
  }
}

async function deliver(): Promise<void> {
  const cover = await loadCover();
  checkSize(cover.bytes, 'source');
  const dir = resolve(outDir());
  checkTargetOutsideSource(dir, cover.path);
  await mkdir(dir, { recursive: true });
  const target = join(dir, COVER);
  await writeFile(target, cover.bytes);
  const landed = await readFile(target);
  checkSize(landed, 'output');
  checkWholeCopy(cover.bytes, landed);
  console.log(
    `delivered ${COVER} (${cover.bytes.length} bytes, sha256 ${sha256(cover.bytes)}) -> ${target}`,
  );
}

deliver().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
