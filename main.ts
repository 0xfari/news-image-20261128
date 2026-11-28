// news-image-20261128 v3 — delivery program (Node 22, stdlib only).
//
// The Saturday 28 November 2026 cover lives in this folder as
// entry.png. This program ships that exact file into the grader's
// output folder and checks the copy by hashing both sides. It draws
// nothing, reaches no network, and reads no environment value other
// than MAKEFUN_OUTPUT_DIR, the documented local stand-in for
// /output. The v3 cover returns to the v1 magazine layout with the
// corrected Kunar toll: 10 killed, 110 wounded, most of them
// children, beside the school in Asadabad.
//
// Try it locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COVER_NAME = 'entry.png';
const BYTE_CEILING = 1024 * 1024; // the 1 MiB gate for a news image
const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;
const DEFAULT_OUTPUT = '/output';

// The cover is a fixed 1024x1024 PNG. Read its size straight out of
// the IHDR chunk (bytes 16-23, big-endian) so a wrong-sized render
// fails loudly here instead of silently shipping.
function pngDimensions(bytes: Buffer): { width: number; height: number } {
  const signature = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  if (bytes.length < 33 || !bytes.subarray(0, 8).equals(signature)) {
    throw new Error(`${COVER_NAME} is not a readable PNG`);
  }
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function assertCoverSize(bytes: Buffer, where: string): void {
  const { width, height } = pngDimensions(bytes);
  if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
    throw new Error(
      `${COVER_NAME} at ${where} is ${width}x${height}, expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}`,
    );
  }
}

// The landed copy must hash exactly like the source; anything else
// means the write was cut short or the disk garbled it.
function assertIdenticalCopy(source: Buffer, landed: Buffer): void {
  const sourceHash = fingerprint(source);
  const landedHash = fingerprint(landed);
  if (sourceHash !== landedHash) {
    throw new Error(
      `${COVER_NAME} did not land whole: ${sourceHash} vs ${landedHash}`,
    );
  }
}

function outputDirFromEnv(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  return fromEnv !== undefined && fromEnv !== '' ? fromEnv : DEFAULT_OUTPUT;
}

function fingerprint(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

async function readCover(): Promise<{ bytes: Buffer; path: string }> {
  const path = join(fileURLToPath(new URL('.', import.meta.url)), COVER_NAME);
  const info = await stat(path);
  if (info.isDirectory()) {
    throw new Error(`expected ${COVER_NAME} to be a file, not a folder`);
  }
  if (info.size === 0) {
    throw new Error(`${COVER_NAME} is empty, nothing to deliver`);
  }
  if (info.size > BYTE_CEILING) {
    throw new Error(
      `${COVER_NAME} is ${info.size} bytes, over the ${BYTE_CEILING} byte gate`,
    );
  }
  return { bytes: await readFile(path), path };
}

async function shipCover(): Promise<void> {
  const cover = await readCover();
  assertCoverSize(cover.bytes, 'source');
  const outDir = outputDirFromEnv();
  await mkdir(outDir, { recursive: true });
  const target = join(outDir, COVER_NAME);
  await writeFile(target, cover.bytes);
  const landed = await readFile(target);
  assertCoverSize(landed, 'output');
  assertIdenticalCopy(cover.bytes, landed);
  console.log(
    `delivered ${COVER_NAME} (${cover.bytes.length} bytes, sha256 ${fingerprint(cover.bytes)}) -> ${target}`,
  );
}

shipCover().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
