/**
 * Extract the largest, cleanest character portrait from each HD sprite image.
 * Run: npx tsx scripts/extract-adopt-portraits.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';

const DIR = path.join(process.cwd(), 'public', 'sprites', 'adopt');
const BG = 230;

interface Region {
  left: number; top: number; right: number; bottom: number;
  width: number; height: number; area: number;
}

async function extractBestCharacter(filename: string) {
  const buf = fs.readFileSync(path.join(DIR, filename));
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const px = Buffer.from(data);

  const visited = new Uint8Array(w * h);

  function isFg(x: number, y: number): boolean {
    if (x < 0 || x >= w || y < 0 || y >= h) return false;
    const i = (y * w + x) * 4;
    return px[i] < BG || px[i+1] < BG || px[i+2] < BG;
  }

  function floodFillBBox(startX: number, startY: number): Region | null {
    const stack = [[startX, startY]];
    let minX = startX, maxX = startX, minY = startY, maxY = startY;
    let count = 0;

    while (stack.length > 0) {
      const [cx, cy] = stack.pop()!;
      const idx = cy * w + cx;
      if (visited[idx]) continue;
      if (!isFg(cx, cy)) continue;
      visited[idx] = 1;
      count++;

      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      if (cx > 0) stack.push([cx - 1, cy]);
      if (cx < w - 1) stack.push([cx + 1, cy]);
      if (cy > 0) stack.push([cx, cy - 1]);
      if (cy < h - 1) stack.push([cx, cy + 1]);
    }

    if (count < 500) return null;

    const rw = maxX - minX + 1;
    const rh = maxY - minY + 1;
    return { left: minX, top: minY, right: maxX, bottom: maxY, width: rw, height: rh, area: count };
  }

  const regions: Region[] = [];
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      if (visited[y * w + x]) continue;
      if (!isFg(x, y)) continue;
      const r = floodFillBBox(x, y);
      if (r) regions.push(r);
    }
  }

  if (regions.length === 0) {
    console.error(`  ❌ No regions found in ${filename}`);
    return;
  }

  regions.sort((a, b) => b.area - a.area);
  const best = regions[0];

  const pad = 15;
  const cropLeft = Math.max(0, best.left - pad);
  const cropTop = Math.max(0, best.top - pad);
  const cropRight = Math.min(w, best.right + pad + 1);
  const cropBottom = Math.min(h, best.bottom + pad + 1);
  const cropW = cropRight - cropLeft;
  const cropH = cropBottom - cropTop;

  // Remove background from cropped region
  const cropped = await sharp(buf)
    .ensureAlpha()
    .extract({ left: cropLeft, top: cropTop, width: cropW, height: cropH })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const cropPx = Buffer.from(cropped.data);
  for (let i = 0; i < cropPx.length; i += 4) {
    if (cropPx[i] >= BG && cropPx[i+1] >= BG && cropPx[i+2] >= BG) {
      cropPx[i+3] = 0;
    }
  }

  const outName = filename.replace('-hd.', '-portrait.');
  await sharp(cropPx, { raw: { width: cropped.info.width, height: cropped.info.height, channels: 4 } })
    .png()
    .toFile(path.join(DIR, outName));

  console.log(`  ✅ ${filename} → ${outName} (${cropW}x${cropH}, region area: ${best.area}px)`);
}

async function main() {
  const files = fs.readdirSync(DIR).filter(f => f.includes('-hd.') && !f.includes('-clean') && !f.includes('-portrait'));
  console.log(`\n🖼️  Extracting portraits from ${files.length} HD images\n`);
  for (const f of files) {
    await extractBestCharacter(f);
  }
  console.log('\n✅ Done\n');
}

main().catch(console.error);
