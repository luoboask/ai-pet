/**
 * Process adoption sprite sheets — only remove white background, keep original resolution.
 * Run: npx tsx scripts/process-adopt-sprites.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';

const DIR = path.join(process.cwd(), 'public', 'sprites', 'adopt');
const BG_THRESHOLD = 235;

async function processOne(filename: string) {
  const inputPath = path.join(DIR, filename);
  const imageBuffer = fs.readFileSync(inputPath);

  const meta = await sharp(imageBuffer).metadata();
  const w = meta.width!, h = meta.height!;

  const { data, info } = await sharp(imageBuffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = Buffer.from(data);

  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    if (r >= BG_THRESHOLD && g >= BG_THRESHOLD && b >= BG_THRESHOLD) {
      pixels[i + 3] = 0;
    }
  }

  const outName = filename.replace(/\.(png|jpg|webp)$/, '-clean.png');
  const outputPath = path.join(DIR, outName);

  await sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toFile(outputPath);

  const cellW = Math.floor(w / 5);
  const cellH = Math.floor(h / 5);
  console.log(`  ✅ ${filename} → ${outName} (${w}x${h}, cell: ${cellW}x${cellH})`);
  return { outName, cellW, cellH };
}

async function main() {
  const files = fs.readdirSync(DIR).filter(f => f.match(/^adopt-.*\.(png|jpg|webp)$/) && !f.includes('-clean'));
  console.log(`\n🧹 Processing ${files.length} sprites (bg removal only)\n`);

  for (const f of files) {
    await processOne(f);
  }

  console.log('\n✅ Done\n');
}

main().catch(console.error);
