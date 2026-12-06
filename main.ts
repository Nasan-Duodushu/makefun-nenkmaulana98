// nenkmaulana98 — "Today's News in One Image: sum up Sunday 6 December 2026".
// The program ships the front page composed in this session (asset.jpg:
// THE WORLD, Sunday 6 December 2026 — Fort Hood execution, the Redkino
// plant strike, Gaza's next storm, Bitcoin below $42,000) and writes those
// exact bytes to /output/entry.png. The gate takes a whole PNG or JPEG of
// at most 1 MiB and 1024x1024; this asset is a JPEG, so the entry is JPEG
// bytes under a .png name. Deterministic: the same bytes every run, no
// network, no clock, no randomness. Every story on the page names its
// source and the date 6 December 2026.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ASSET = "asset.jpg";
const OUT = "/output/entry.png";
const MAX_BYTES = 1024 * 1024;
const MAX_SIDE = 1024;

function assetPath(): string {
  return join(dirname(fileURLToPath(import.meta.url)), ASSET);
}

function loadAsset(): Buffer {
  const path = assetPath();
  if (!existsSync(path)) throw new Error(`asset missing: ${path}`);
  return readFileSync(path);
}

function jpegDims(jpeg: Buffer): { width: number; height: number } {
  // Walk the JPEG marker segments; the first Start-Of-Frame segment
  // carries height then width as big-endian 16-bit values.
  let at = 2; // past the FFD8 start marker
  for (;;) {
    if (at + 9 >= jpeg.length) throw new Error("no SOF marker in asset.jpg");
    if (jpeg[at] !== 0xff) throw new Error(`bad marker byte at ${at}`);
    const marker = jpeg[at + 1];
    const isFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) {
      return { height: jpeg.readUInt16BE(at + 5), width: jpeg.readUInt16BE(at + 7) };
    }
    const segLen = jpeg.readUInt16BE(at + 2);
    if (segLen < 2) throw new Error(`corrupt segment length ${segLen} at ${at}`);
    at += 2 + segLen;
  }
}

function validate(jpeg: Buffer): { width: number; height: number } {
  const problems: string[] = [];
  if (jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) {
    problems.push("not a JPEG (no FFD8 magic)");
  }
  if (jpeg[jpeg.length - 2] !== 0xff || jpeg[jpeg.length - 1] !== 0xd9) {
    problems.push("truncated (no FFD9 end marker)");
  }
  if (jpeg.length > MAX_BYTES) problems.push(`${jpeg.length} bytes, over the 1 MiB gate`);
  if (problems.length > 0) throw new Error(`asset.jpg invalid: ${problems.join("; ")}`);
  const dims = jpegDims(jpeg);
  if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
    throw new Error(`asset is ${dims.width}x${dims.height}, over the 1024x1024 gate`);
  }
  return dims;
}

function main(): void {
  const jpeg = loadAsset();
  const dims = validate(jpeg);
  mkdirSync("/output", { recursive: true });
  writeFileSync(OUT, jpeg);
  const written = readFileSync(OUT);
  if (!written.equals(jpeg)) throw new Error("read-back mismatch: entry.png differs from asset.jpg");
  const digest = createHash("sha256").update(written).digest("hex").slice(0, 16);
  // Name the page in the log so a run's output identifies what it wrote.
  console.log(`THE WORLD — Sunday 6 December 2026: ${written.length} bytes (${dims.width}x${dims.height} JPEG) to ${OUT} sha256:${digest}`);
}

main();
