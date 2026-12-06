// Sunday 6 December 2026 — front-page publisher.
// The finished front page sits beside this file as entry.png: one 1024x1024
// page holding the whole of Sunday 6 December 2026. This script checks the
// page is exactly that one, then hands a verified copy to the folder the
// grader names, and refuses to hand over anything else.
import * as fs from "node:fs";
import * as crypto from "node:crypto";
import * as path from "node:path";

const MAX_BYTES = 1048576;
const SIDE_MAX = 1024;
const WANT_MD5 = "bab7c8aa378f4f8cc03fd8102f5f63ad";
const TAIL = Buffer.from("0000000049454e44ae426082", "hex");

function die(note: string): never {
  console.error(`will not publish: ${note}`);
  process.exit(1);
}

function pngSize(buf: Buffer): { w: number; h: number } | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24) return null;
  if (!sig.every((b, i) => buf[i] === b)) return null;
  if (buf.toString("ascii", 12, 16) !== "IHDR") return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

const destDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const srcFile = new URL("./entry.png", import.meta.url);

let data: Buffer;
try {
  data = fs.readFileSync(srcFile);
} catch {
  die("cannot read entry.png beside main.ts");
}

const size = pngSize(data);
const hash = crypto.createHash("md5").update(data).digest("hex");
const problems: string[] = [];
if (data.length === 0) problems.push("the file is empty");
if (size === null) problems.push("not a PNG image (signature or IHDR missing)");
if (data.length > MAX_BYTES) problems.push(`${data.length} bytes is over the 1 MiB ceiling`);
if (size && (size.w > SIDE_MAX || size.h > SIDE_MAX)) {
  problems.push(`${size.w}x${size.h} is larger than 1024x1024`);
}
// A complete PNG ends in a 12-byte IEND chunk (zero length + "IEND" + CRC);
// anything shorter is cut off, so a file missing that tail is refused.
if (size !== null && !data.subarray(-12).equals(TAIL)) {
  problems.push("the file does not end with the IEND trailer, so it may be truncated");
}
if (hash !== WANT_MD5) {
  problems.push(`md5 ${hash} is not the 6 December front page (${WANT_MD5})`);
}
for (const p of problems) console.error(`gate: ${p}`);
if (problems.length > 0) process.exit(1);

fs.mkdirSync(destDir, { recursive: true });
const destFile = path.join(destDir, "entry.png");
fs.copyFileSync(srcFile, destFile);

const back = fs.readFileSync(destFile);
if (!back.equals(data)) {
  die("the copy in the output folder differs from entry.png");
}
console.log(`wrote ${destFile}: ${data.length} bytes${size ? `, ${size.w}x${size.h}px` : ""}, md5 ${hash}`);
