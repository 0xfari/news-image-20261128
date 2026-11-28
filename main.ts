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
const DEFAULT_OUTPUT = '/output';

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
  const outDir = outputDirFromEnv();
  await mkdir(outDir, { recursive: true });
  const target = join(outDir, COVER_NAME);
  await writeFile(target, cover.bytes);
  const landed = await readFile(target);
  const sourceHash = fingerprint(cover.bytes);
  const landedHash = fingerprint(landed);
  if (sourceHash !== landedHash) {
    throw new Error(
      `${COVER_NAME} did not land whole: ${sourceHash} vs ${landedHash}`,
    );
  }
  console.log(
    `delivered ${COVER_NAME} (${cover.bytes.length} bytes, sha256 ${sourceHash}) -> ${target}`,
  );
}

shipCover().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
