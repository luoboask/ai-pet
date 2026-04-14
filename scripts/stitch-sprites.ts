/**
 * Stitch multiple 5x5 sprite grids into a single composite sheet per species.
 * Output: 5 columns × 20 rows = 100 frames per species.
 * Run: npx tsx scripts/stitch-sprites.ts
 */

import sharp from 'sharp';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';

const GEN_DIR = join(process.cwd(), 'public', 'sprites', 'generated');
const OUT_DIR = join(process.cwd(), 'public', 'sprites');

// Pick the best variant (first one) for each sheet
const SPECIES_SHEETS: Record<string, { base: string; emotions: string; interactions: string; health: string }> = {
  dog: {
    base: join(GEN_DIR, 'dog-adult-0.webp'),
    emotions: join(GEN_DIR, 'dog-emotions-0.webp'),
    interactions: join(GEN_DIR, 'dog-interactions-0.webp'),
    health: join(GEN_DIR, 'dog-health-0.webp'),
  },
  ai_original: {
    base: join(GEN_DIR, 'ai-adult-0.webp'),
    emotions: join(GEN_DIR, 'ai-emotions-0.webp'),
    interactions: join(GEN_DIR, 'ai-interactions-0.webp'),
    health: join(GEN_DIR, 'ai-health-0.webp'),
  },
  cat_baby: {
    base: join(GEN_DIR, 'cat-baby-0.webp'),
    emotions: join(GEN_DIR, 'cat-emotions-0.webp'),
    interactions: join(GEN_DIR, 'cat-interactions-0.webp'),
    health: join(GEN_DIR, 'cat-health-0.webp'),
  },
};

async function stitchSpecies(name: string, sheets: { base: string; emotions: string; interactions: string; health: string }) {
  const order = [sheets.base, sheets.emotions, sheets.interactions, sheets.health];
  
  for (const f of order) {
    if (!existsSync(f)) {
      console.error(`❌ [${name}] Missing: ${f}`);
      return;
    }
  }

  // Get dimensions of first sheet
  const meta = await sharp(order[0]).metadata();
  const width = meta.width!;
  const singleHeight = meta.height!;
  const totalHeight = singleHeight * 4;

  console.log(`📐 [${name}] Each sheet: ${width}×${singleHeight}, composite: ${width}×${totalHeight}`);

  // Load all sheets as raw buffers
  const buffers = await Promise.all(
    order.map(async (path) => {
      return await sharp(path)
        .resize(width, singleHeight, { fit: 'fill' })
        .ensureAlpha()
        .raw()
        .toBuffer();
    })
  );

  // Create composite by vertically stacking
  const compositeBuffer = Buffer.concat(buffers);

  const outPath = join(OUT_DIR, `${name}-composite.png`);
  await sharp(compositeBuffer, {
    raw: {
      width,
      height: totalHeight,
      channels: 4,
    },
  })
    .png()
    .toFile(outPath);

  console.log(`✅ [${name}] Saved: ${outPath} (${width}×${totalHeight})`);
  return { width, singleHeight, totalHeight };
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  console.log('\n🧵 Stitching sprite composites...\n');

  for (const [name, sheets] of Object.entries(SPECIES_SHEETS)) {
    try {
      await stitchSpecies(name, sheets);
    } catch (err) {
      console.error(`❌ [${name}] Stitch failed:`, (err as Error).message);
    }
  }

  console.log('\n🎉 Done! Composite sheets saved to public/sprites/\n');
  console.log('Frame layout (5 columns × 20 rows = 100 frames):');
  console.log('  Rows  0-4  (frames  0-24): Base actions');
  console.log('  Rows  5-9  (frames 25-49): Emotions');
  console.log('  Rows 10-14 (frames 50-74): Interactions');
  console.log('  Rows 15-19 (frames 75-99): Health & Activities');
}

main().catch(console.error);
