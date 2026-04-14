/**
 * Stitch individual animation frames back into clean sprite sheets.
 * Reads frames from anim/{id}/, cleans up edge artifacts,
 * normalizes to uniform cell size, and outputs a single sprite sheet.
 *
 * Run: npx tsx scripts/stitch-anim-sheet.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';

const DIR = path.join(process.cwd(), 'public', 'sprites', 'adopt');
const ANIM_DIR = path.join(DIR, 'anim');
const COLS = 6;
const ROWS = 4;
const TOTAL = COLS * ROWS;
const EDGE_CLEAN = 3; // clear this many pixels from each edge

async function stitchSheet(id: string) {
  const frameDir = path.join(ANIM_DIR, id);
  if (!fs.existsSync(frameDir)) return null;

  // Read all frames and find the max dimensions
  const frames: { px: Buffer; w: number; h: number }[] = [];

  for (let i = 0; i < TOTAL; i++) {
    const framePath = path.join(frameDir, `${i}.png`);
    if (!fs.existsSync(framePath)) {
      frames.push({ px: Buffer.alloc(4), w: 1, h: 1 });
      continue;
    }

    const { data, info } = await sharp(framePath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const px = Buffer.from(data);

    // Clean edge artifacts (grid line remnants)
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const isEdge = x < EDGE_CLEAN || x >= info.width - EDGE_CLEAN ||
                       y < EDGE_CLEAN || y >= info.height - EDGE_CLEAN;
        const idx = (y * info.width + x) * 4;

        // Remove light gray pixels everywhere (grid lines)
        const r = px[idx], g = px[idx + 1], b = px[idx + 2];
        if (r >= 200 && g >= 200 && b >= 200) {
          px[idx + 3] = 0;
        }

        // Clear edge pixels more aggressively
        if (isEdge && px[idx + 3] > 0) {
          const brightness = (r + g + b) / 3;
          if (brightness > 150) {
            px[idx + 3] = 0;
          }
        }
      }
    }

    frames.push({ px, w: info.width, h: info.height });
  }

  // Use uniform cell size: max across all frames
  const cellW = Math.max(...frames.map(f => f.w));
  const cellH = Math.max(...frames.map(f => f.h));

  // Create output sheet
  const sheetW = cellW * COLS;
  const sheetH = cellH * ROWS;
  const sheet = Buffer.alloc(sheetW * sheetH * 4);

  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const offX = col * cellW + Math.floor((cellW - f.w) / 2);
    const offY = row * cellH + (cellH - f.h); // align bottom

    for (let y = 0; y < f.h; y++) {
      for (let x = 0; x < f.w; x++) {
        const srcIdx = (y * f.w + x) * 4;
        const dstX = offX + x;
        const dstY = offY + y;
        if (dstX < 0 || dstX >= sheetW || dstY < 0 || dstY >= sheetH) continue;
        const dstIdx = (dstY * sheetW + dstX) * 4;
        sheet[dstIdx] = f.px[srcIdx];
        sheet[dstIdx + 1] = f.px[srcIdx + 1];
        sheet[dstIdx + 2] = f.px[srcIdx + 2];
        sheet[dstIdx + 3] = f.px[srcIdx + 3];
      }
    }
  }

  const outFile = `${id}-sheet.png`;
  await sharp(sheet, { raw: { width: sheetW, height: sheetH, channels: 4 } })
    .png()
    .toFile(path.join(DIR, outFile));

  console.log(`  ✅ ${id} → ${outFile} (${sheetW}×${sheetH}, cell: ${cellW}×${cellH})`);
  return { id, sheetW, sheetH, cellW, cellH };
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(path.join(ANIM_DIR, 'manifest.json'), 'utf-8'));
  const ids = Object.keys(manifest);

  console.log(`\n🧩 Stitching ${ids.length} sprite sheets\n`);

  const results: { id: string; cellW: number; cellH: number }[] = [];
  for (const id of ids) {
    const r = await stitchSheet(id);
    if (r) results.push(r);
  }

  // Write sheet manifest
  const sheetManifest: Record<string, { cellW: number; cellH: number }> = {};
  for (const r of results) {
    sheetManifest[r.id] = { cellW: r.cellW, cellH: r.cellH };
  }
  fs.writeFileSync(path.join(DIR, 'sheet-manifest.json'), JSON.stringify(sheetManifest, null, 2));

  console.log('\n📋 Sheet manifest written');
  console.log('✅ Done\n');
}

main().catch(console.error);
