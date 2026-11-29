#!/usr/bin/env node
// news-image-20261128 v5 entrypoint.
// Takes the rendered cover (entry.png, produced by draw-v5.py) sitting
// next to this script, validates it, and ships an identical copy into
// the directory named by MAKEFUN_OUTPUT_DIR. The shipped file is then
// re-checked byte-for-byte, so what the grader receives is exactly
// what the generator drew: a 1024x1024 navy/gold magazine cover
// summing up Saturday 28 November 2026 (Kunar school blast hero,
// six story cards, IN BRIEF strip, markets ticker).
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;
const MAX_BYTES = 1024 * 1024;
const COVER_NAME = "entry.png";

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function sha256Hex(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

// PNG layout: 8-byte signature, then the IHDR chunk. Width lives at
// bytes 16..19 and height at bytes 20..23, both big-endian.
function readPngDimensions(buffer, label) {
  if (buffer.length < 24) fail(`${label} is too short to be a PNG (${buffer.length} bytes)`);
  if (buffer[0] !== 0x89 || buffer[1] !== 0x50 || buffer[2] !== 0x4e || buffer[3] !== 0x47) {
    fail(`${label} does not start with the PNG signature`);
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  return { width, height };
}

const scriptDir = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(scriptDir, COVER_NAME);

if (!existsSync(sourcePath)) fail(`source cover not found: ${sourcePath}`);

const sourceStat = statSync(sourcePath);
if (sourceStat.size > MAX_BYTES) {
  fail(`source cover is ${sourceStat.size} bytes, over the 1 MiB limit`);
}
const sourceBytes = readFileSync(sourcePath);
const { width, height } = readPngDimensions(sourceBytes, "source cover");
if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
  fail(`source cover is ${width}x${height}, expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}`);
}
const sourceHash = sha256Hex(sourceBytes);

const outDirRaw = process.env.MAKEFUN_OUTPUT_DIR;
if (!outDirRaw) fail("MAKEFUN_OUTPUT_DIR is not set");
const outDir = resolve(outDirRaw);
if (outDir === resolve(scriptDir)) {
  fail("MAKEFUN_OUTPUT_DIR must not be the source directory");
}
mkdirSync(outDir, { recursive: true });

const targetPath = join(outDir, COVER_NAME);
copyFileSync(sourcePath, targetPath);

const landedBytes = readFileSync(targetPath);
if (landedBytes.length !== sourceBytes.length) {
  fail(`landed copy is ${landedBytes.length} bytes, source is ${sourceBytes.length}`);
}
// Second size assertion: the landed copy must decode to the same
// dimensions as the source, so a truncated or swapped write cannot
// slip past the byte-count and hash checks above.
const landedDims = readPngDimensions(landedBytes, "landed copy");
if (landedDims.width !== EXPECTED_WIDTH || landedDims.height !== EXPECTED_HEIGHT) {
  fail(`landed copy is ${landedDims.width}x${landedDims.height}, expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}`);
}
const landedHash = sha256Hex(landedBytes);
if (landedHash !== sourceHash) {
  fail(`landed copy hash ${landedHash} does not match source ${sourceHash}`);
}

console.log(`shipped ${COVER_NAME} (${sourceBytes.length} bytes, ${width}x${height}, sha256 ${sourceHash}) to ${outDir}`);
