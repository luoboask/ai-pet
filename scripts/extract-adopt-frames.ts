/**
 * Extract individual frames from 5x5 clean sprite sheets.
 * Saves valid (non-empty) frames as separate PNGs.
 * Run: npx tsx scripts/extract-adopt-frames.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';

const DIR = path.join(process.cwd(), 'public', 'sprites', 'adopt');
const COLS = 5;
const ROWS = 5;

async function extractFrames(filename: string) {
  const id = filename.replace('-clean.png', '');
  const framesDir = path.join(DIR, 'frames', id);
  fs.mkdirSync(framesDir, { recursive: true });

  const buf = fs.readFileSync(path.join(DIR, filename));
  const meta = await sharp(buf).metadata();
  const w = meta.width!, h = meta.height!;
  const cellW = Math.floor(w / COLS);
  const cellH = Math.floor(h / ROWS);

  const validFrames: number[] = [];

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const idx = row * COLS + col;
      const left = col * cellW;
      const top = row * cellH;

      const frameBuf = await sharp(buf)
        .extract({ left, top, width: cellW, height: cellH })
        .ensureAlpha()
        .raw()
        .toBuffer();

      let opaquePixels = 0;
      for (let i = 3; i < frameBuf.length; i += 4) {
        if (frameBuf[i] > 20) opaquePixels++;
      }

      const fillRatio = opaquePixels / (cellW * cellH);
      if (fillRatio < 0.02) continue; // skip empty frames

      await sharp(buf)
        .extract({ left, top, width: cellW, height: cellH })
        .png()
        .toFile(path.join(framesDir, `${idx}.png`));

      validFrames.push(idx);
    }
  }

  console.log(`  ${id}: ${validFrames.length}/25 valid frames [${validFrames.join(',')}]`);
  return { id, validFrames, cellW, cellH };
}

async function main() {
  const files = fs.readdirSync(DIR).filter(f =>
    f.endsWith('-clean.png') && !f.includes('-hd')
  );

  console.log(`\n🎞️  Extracting frames from ${files.length} sprite sheets\n`);

  const results: { id: string; validFrames: number[]; cellW: number; cellH: number }[] = [];

  for (const f of files) {
    results.push(await extractFrames(f));
  }

  // Write manifest
  const manifest: Record<string, { frames: number[]; cellW: number; cellH: number }> = {};
  for (const r of results) {
    manifest[r.id] = { frames: r.validFrames, cellW: r.cellW, cellH: r.cellH };
  }

  const manifestPath = path.join(DIR, 'frames', 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\n📋 Manifest: ${manifestPath}`);
  console.log('✅ Done\n');
}

main().catch(console.error);
