/**
 * Pixel diff between two screenshots — used to prove refactors are visually
 * inert. Usage: node scripts/pixdiff.mjs before.png after.png
 */
import sharp from "sharp";
const [a, b] = process.argv.slice(2);
const A = await sharp(a).raw().toBuffer({ resolveWithObject: true });
const B = await sharp(b).raw().toBuffer({ resolveWithObject: true });
const { width, height, channels } = A.info;
if (B.info.width !== width || B.info.height !== height) {
  console.log(`SIZE MISMATCH ${width}x${height} vs ${B.info.width}x${B.info.height}`);
  process.exit(1);
}
let diff = 0, maxDelta = 0;
const rows = new Set();
for (let i = 0; i < A.data.length; i += channels) {
  const d = Math.abs(A.data[i]-B.data[i]) + Math.abs(A.data[i+1]-B.data[i+1]) + Math.abs(A.data[i+2]-B.data[i+2]);
  if (d > 12) { diff++; rows.add(Math.floor((i / channels) / width)); }
  if (d > maxDelta) maxDelta = d;
}
const px = width * height;
console.log(`${(diff/px*100).toFixed(3)}% pixels differ (${diff}/${px}), max channel delta ${maxDelta}, ${rows.size} affected rows`);
