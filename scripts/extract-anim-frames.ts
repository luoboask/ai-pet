/**
 * Extract animation frames from 6×4 grid sprite sheets.
 * Uses grid-based slicing with inner margin to avoid grid lines,
 * then trims each frame to its content bounding box and normalizes size.
 *
 * Run: npx tsx scripts/extract-anim-frames.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';

const DIR = path.join(process.cwd(), 'public', 'sprites', 'adopt');
const OUT_BASE = path.join(DIR, 'anim');
const COLS = 6;
const ROWS = 4;
const MARGIN = 4; // pixels to trim from each cell edge to avoid grid lines
const BG = 220;

interface FrameInfo {
  col: number; row: number; idx: number;
  contentW: number; contentH: number;
}

async function processSheet(filename: string) {
  const id = filename.replace('-anim-clean.png', '');
  const outDir = path.join(OUT_BASE, id);
  fs.mkdirSync(outDir, { recursive: true });

  const buf = fs.readFileSync(path.join(DIR, filename));
  const meta = await sharp(buf).metadata();
  const imgW = meta.width!, imgH = meta.height!;
  const cellW = Math.floor(imgW / COLS);
  const cellH = Math.floor(imgH / ROWS);
  const innerW = cellW - MARGIN * 2;
  const innerH = cellH - MARGIN * 2;

  const frames: FrameInfo[] = [];

  // First pass: extract all cells and find content bounds
  const cellBuffers: { px: Buffer; w: number; h: number; contentBox: { l: number; t: number; r: number; b: number } }[] = [];

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const left = col * cellW + MARGIN;
      const top = row * cellH + MARGIN;

      const { data, info } = await sharp(buf)
        .extract({ left, top, width: innerW, height: innerH })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const px = Buffer.from(data);

      // Remove remaining background
      for (let i = 0; i < px.length; i += 4) {
        if (px[i] >= BG && px[i + 1] >= BG && px[i + 2] >= BG) {
          px[i + 3] = 0;
        }
      }

      // Find content bounding box
      let minX = innerW, maxX = 0, minY = innerH, maxY = 0;
      let hasContent = false;
      for (let y = 0; y < innerH; y++) {
        for (let x = 0; x < innerW; x++) {
          if (px[(y * innerW + x) * 4 + 3] > 30) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            hasContent = true;
          }
        }
      }

      if (!hasContent) {
        cellBuffers.push({ px, w: innerW, h: innerH, contentBox: { l: 0, t: 0, r: 0, b: 0 } });
      } else {
        cellBuffers.push({ px, w: innerW, h: innerH, contentBox: { l: minX, t: minY, r: maxX, b: maxY } });
      }
    }
  }

  // Find the max content dimensions across all cells
  let maxContentW = 0, maxContentH = 0;
  for (const cell of cellBuffers) {
    const cw = cell.contentBox.r - cell.contentBox.l + 1;
    const ch = cell.contentBox.b - cell.contentBox.t + 1;
    if (cw > maxContentW) maxContentW = cw;
    if (ch > maxContentH) maxContentH = ch;
  }

  const PAD = 6;
  const frameW = maxContentW + PAD * 2;
  const frameH = maxContentH + PAD * 2;

  // Second pass: extract content and center in uniform canvas
  for (let i = 0; i < cellBuffers.length; i++) {
    const cell = cellBuffers[i];
    const { l, t, r, b } = cell.contentBox;
    const cw = r - l + 1;
    const ch = b - t + 1;

    if (cw <= 1 || ch <= 1) continue; // skip empty

    // Center horizontally, align to bottom
    const canvas = Buffer.alloc(frameW * frameH * 4);
    const offX = Math.floor((frameW - cw) / 2);
    const offY = frameH - ch - PAD;

    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const srcIdx = ((y + t) * cell.w + (x + l)) * 4;
        const dstIdx = ((y + offY) * frameW + (x + offX)) * 4;
        canvas[dstIdx] = cell.px[srcIdx];
        canvas[dstIdx + 1] = cell.px[srcIdx + 1];
        canvas[dstIdx + 2] = cell.px[srcIdx + 2];
        canvas[dstIdx + 3] = cell.px[srcIdx + 3];
      }
    }

    const row = Math.floor(i / COLS);
    const col = i % COLS;

    await sharp(canvas, { raw: { width: frameW, height: frameH, channels: 4 } })
      .png()
      .toFile(path.join(outDir, `${i}.png`));

    frames.push({ col, row, idx: i, contentW: cw, contentH: ch });
  }

  console.log(`  ✅ ${id}: ${frames.length}/24 frames (${frameW}×${frameH})`);
  return { id, count: frames.length, frameW, frameH };
}

async function main() {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('-anim-clean.png'));
  console.log(`\n🎞️  Grid-based frame extraction from ${files.length} sheets (${COLS}×${ROWS} grid)\n`);

  fs.mkdirSync(OUT_BASE, { recursive: true });

  const results: { id: string; count: number; frameW: number; frameH: number }[] = [];
  for (const f of files) {
    results.push(await processSheet(f));
  }

  // Write manifest
  const manifest: Record<string, { frameCount: number; frameW: number; frameH: number }> = {};
  for (const r of results) {
    manifest[r.id] = { frameCount: r.count, frameW: r.frameW, frameH: r.frameH };
  }
  fs.writeFileSync(path.join(OUT_BASE, 'manifest.json'), JSON.stringify(manifest, null, 2));

  console.log('\n📋 Summary:');
  for (const r of results) {
    console.log(`  ${r.id}: ${r.count} frames (${r.frameW}×${r.frameH})`);
  }
  console.log('\n✅ Done\n');
}

main().catch(console.error);
