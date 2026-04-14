/**
 * Unified sprite sheet processor.
 *
 * Takes any AI-generated sprite sheet (webp, png, etc.) and produces
 * a clean, normalized pet-sheet.png with transparent background.
 *
 * Modes:
 *   --normalize (default)  Detect bounding boxes, scale to uniform height,
 *                          center+bottom-align, remove background.
 *   --clean-only           Just remove background, keep original grid.
 *
 * Usage:
 *   npx tsx scripts/process-sprite-sheet.ts <input> [options]
 *   npx tsx scripts/process-sprite-sheet.ts public/sprites/ai-raw.webp
 *   npx tsx scripts/process-sprite-sheet.ts input.png --cols 4 --rows 4 --clean-only
 *   npx tsx scripts/process-sprite-sheet.ts input.png --output public/sprites/pet-sheet.png
 */

import sharp from 'sharp';
import * as fs from 'fs';
import * as path from 'path';

interface Options {
  inputPath: string;
  outputPath: string;
  cols: number;
  rows: number;
  bgThreshold: number;
  cleanOnly: boolean;
  minSpriteSize: number;
}

function parseArgs(): Options {
  const args = process.argv.slice(2);
  const inputPath = args[0] ?? 'public/sprites/ai-raw.webp';
  let cols = 5, rows = 5, bgThreshold = 240, cleanOnly = false, minSpriteSize = 40;
  let outputPath = '';

  for (let i = 1; i < args.length; i++) {
    const val = args[i + 1];
    switch (args[i]) {
      case '--cols':          cols = parseInt(val, 10); i++; break;
      case '--rows':          rows = parseInt(val, 10); i++; break;
      case '--threshold':     bgThreshold = parseInt(val, 10); i++; break;
      case '--output':        outputPath = val; i++; break;
      case '--min-size':      minSpriteSize = parseInt(val, 10); i++; break;
      case '--clean-only':    cleanOnly = true; break;
    }
  }

  if (!outputPath) {
    outputPath = 'public/sprites/pet-sheet.png';
  }

  return {
    inputPath: path.resolve(process.cwd(), inputPath),
    outputPath: path.resolve(process.cwd(), outputPath),
    cols, rows, bgThreshold, cleanOnly, minSpriteSize,
  };
}

interface BBox {
  left: number; top: number; width: number; height: number; empty: boolean;
}

function findBBox(
  pixels: Buffer, imgWidth: number, channels: number,
  cellLeft: number, cellTop: number, cellWidth: number, cellHeight: number,
  threshold: number,
): BBox {
  let minX = cellWidth, minY = cellHeight, maxX = -1, maxY = -1;
  for (let y = 0; y < cellHeight; y++) {
    for (let x = 0; x < cellWidth; x++) {
      const px = ((cellTop + y) * imgWidth + (cellLeft + x)) * channels;
      const r = pixels[px], g = pixels[px + 1], b = pixels[px + 2];
      if (r < threshold || g < threshold || b < threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { left: 0, top: 0, width: 0, height: 0, empty: true };
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1, empty: false };
}

function removeBackground(pixels: Buffer, threshold: number): void {
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] >= threshold && pixels[i + 1] >= threshold && pixels[i + 2] >= threshold) {
      pixels[i + 3] = 0;
    }
  }
}

function median(arr: number[]): number {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function cleanOnly(opts: Options) {
  const meta = await sharp(opts.inputPath).metadata();
  const frameWidth = Math.floor(meta.width! / opts.cols);
  const frameHeight = Math.floor(meta.height! / opts.rows);
  const canvasWidth = frameWidth * opts.cols;
  const canvasHeight = frameHeight * opts.rows;

  console.log(`Input: ${meta.width}x${meta.height} (${meta.format})`);
  console.log(`Grid: ${opts.cols}x${opts.rows}, frame: ${frameWidth}x${frameHeight}`);

  const { data, info } = await sharp(opts.inputPath)
    .resize(canvasWidth, canvasHeight, { fit: 'cover' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = Buffer.from(data);
  removeBackground(pixels, opts.bgThreshold);

  fs.mkdirSync(path.dirname(opts.outputPath), { recursive: true });
  await sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toFile(opts.outputPath);

  console.log(`\nOutput: ${opts.outputPath}`);
  console.log(`\nConfig: frameWidth=${frameWidth}, frameHeight=${frameHeight}, columns=${opts.cols}`);
}

async function normalize(opts: Options) {
  if (!fs.existsSync(opts.inputPath)) {
    console.error(`File not found: ${opts.inputPath}`);
    process.exit(1);
  }

  const imageBuffer = await sharp(opts.inputPath).png().toBuffer();
  const meta = await sharp(imageBuffer).metadata();
  const imgW = meta.width!, imgH = meta.height!;
  const cellW = Math.floor(imgW / opts.cols);
  const cellH = Math.floor(imgH / opts.rows);

  console.log(`Input: ${imgW}x${imgH}, grid ${opts.cols}x${opts.rows}, cell ${cellW}x${cellH}`);

  const { data, info } = await sharp(imageBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixels = Buffer.from(data);

  const allBBoxes: { bbox: BBox; origIdx: number }[] = [];
  for (let r = 0; r < opts.rows; r++) {
    for (let c = 0; c < opts.cols; c++) {
      const idx = r * opts.cols + c;
      const bbox = findBBox(pixels, info.width, info.channels, c * cellW, r * cellH, cellW, cellH, opts.bgThreshold);
      const tag = bbox.empty ? 'EMPTY' : `${bbox.width}x${bbox.height}`;
      console.log(`  [${String(idx).padStart(2)}] ${tag}`);
      allBBoxes.push({ bbox, origIdx: idx });
    }
  }

  const valid = allBBoxes.filter(f =>
    !f.bbox.empty && f.bbox.width >= opts.minSpriteSize && f.bbox.height >= opts.minSpriteSize
  );
  console.log(`\nValid: ${valid.length}/${allBBoxes.length}`);

  const refH = Math.round(median(valid.map(f => f.bbox.height)));
  console.log(`Reference height (median): ${refH}px`);

  const scaled = valid.map(f => {
    const scale = refH / f.bbox.height;
    return { ...f, scaledW: Math.round(f.bbox.width * scale), scaledH: refH, scale };
  });

  const maxScaledW = Math.max(...scaled.map(s => s.scaledW));
  const padding = 4;
  const frameSize = Math.ceil((Math.max(maxScaledW, refH) + padding * 2) / 2) * 2;

  const outCols = Math.min(valid.length, 5);
  const outRows = Math.ceil(valid.length / outCols);
  const outW = outCols * frameSize, outH = outRows * frameSize;

  console.log(`Frame size: ${frameSize}x${frameSize}, output: ${outW}x${outH} (${outCols}x${outRows})`);

  const composites: { input: Buffer; left: number; top: number }[] = [];

  for (let fi = 0; fi < scaled.length; fi++) {
    const { bbox, origIdx, scaledW, scaledH } = scaled[fi];
    const srcCol = origIdx % opts.cols, srcRow = Math.floor(origIdx / opts.cols);
    const srcLeft = srcCol * cellW + bbox.left;
    const srcTop = srcRow * cellH + bbox.top;

    const { data: sprData, info: sprInfo } = await sharp(imageBuffer)
      .ensureAlpha()
      .extract({ left: srcLeft, top: srcTop, width: bbox.width, height: bbox.height })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const sprPixels = Buffer.from(sprData);
    removeBackground(sprPixels, opts.bgThreshold);

    let buf = await sharp(sprPixels, { raw: { width: sprInfo.width, height: sprInfo.height, channels: 4 } })
      .png().toBuffer();
    buf = await sharp(buf).resize(scaledW, scaledH, { fit: 'fill' }).png().toBuffer();

    const dstCol = fi % outCols, dstRow = Math.floor(fi / outCols);
    const dstLeft = dstCol * frameSize + Math.floor((frameSize - scaledW) / 2);
    const dstTop = dstRow * frameSize + (frameSize - padding - scaledH);

    composites.push({ input: buf, left: Math.max(0, dstLeft), top: Math.max(0, dstTop) });
  }

  fs.mkdirSync(path.dirname(opts.outputPath), { recursive: true });
  await sharp({
    create: { width: outW, height: outH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite(composites).png().toFile(opts.outputPath);

  console.log(`\nOutput: ${opts.outputPath}`);
  console.log('\nMapping (new -> original):');
  scaled.forEach((f, i) => {
    console.log(`  ${String(i).padStart(2)} <- orig[${String(f.origIdx).padStart(2)}]  ${f.bbox.width}x${f.bbox.height} -> ${f.scaledW}x${f.scaledH} (x${f.scale.toFixed(2)})`);
  });
  console.log(`\nConfig: frameWidth=${frameSize}, frameHeight=${frameSize}, columns=${outCols}`);
}

async function main() {
  const opts = parseArgs();
  console.log(`Mode: ${opts.cleanOnly ? 'clean-only' : 'normalize'}`);

  if (opts.cleanOnly) {
    await cleanOnly(opts);
  } else {
    await normalize(opts);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
