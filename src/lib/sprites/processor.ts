/**
 * Server-side sprite sheet processor.
 *
 * Takes a raw AI-generated sprite sheet image buffer and produces a
 * normalized, animation-ready sprite sheet with:
 *   - Background removed (transparent)
 *   - All sprites scaled to uniform height
 *   - Bottom-aligned, horizontally centered
 *   - Noise frames filtered out
 */

import sharp from 'sharp';
import * as fs from 'fs';
import * as path from 'path';
import type { SpriteAnimationDef, SpriteSheetConfig } from './types';

const BG_THRESHOLD = 235;
const MIN_SPRITE_SIZE = 50;

interface BBox {
  left: number; top: number; width: number; height: number; empty: boolean;
}

export interface ProcessResult {
  outputPath: string;
  config: SpriteSheetConfig;
  frameCount: number;
  frameSize: number;
}

function findBBox(
  pixels: Buffer, imgWidth: number, channels: number,
  cellLeft: number, cellTop: number, cellWidth: number, cellHeight: number,
): BBox {
  let minX = cellWidth, minY = cellHeight, maxX = -1, maxY = -1;
  for (let y = 0; y < cellHeight; y++) {
    for (let x = 0; x < cellWidth; x++) {
      const px = ((cellTop + y) * imgWidth + (cellLeft + x)) * channels;
      const r = pixels[px], g = pixels[px + 1], b = pixels[px + 2];
      if (r < BG_THRESHOLD || g < BG_THRESHOLD || b < BG_THRESHOLD) {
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

function median(arr: number[]): number {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Build a default animation config based on the expected 5x5 grid layout.
 */
function buildDefaultAnimations(frameCount: number): Record<string, SpriteAnimationDef> {
  if (frameCount < 5) {
    return { idle: { frames: Array.from({ length: frameCount }, (_, i) => i), fps: 2, loop: true } };
  }

  const cap = (indices: number[]) => indices.filter(i => i < frameCount);

  return {
    idle:          { frames: cap([10, 11, 10, 11]),     fps: 2,   loop: true },
    walk:          { frames: cap([2, 12, 22, 12]),      fps: 5,   loop: true },
    eat:           { frames: cap([0, 4, 4, 0]),         fps: 3,   loop: true },
    sleep:         { frames: cap([17, 17]),              fps: 0.5, loop: true },
    happy:         { frames: cap([11, 10, 11, 10]),     fps: 4,   loop: true },
    sad:           { frames: cap([10, 14, 10]),          fps: 1.5, loop: true },
    explore_out:   { frames: cap([10, 2, 12, 22]),      fps: 4,   loop: false },
    explore_back:  { frames: cap([22, 12, 2, 10]),      fps: 4,   loop: false },
    happy_squint:  { frames: cap([11, 10]),              fps: 3,   loop: true },
    purr:          { frames: cap([10, 11]),              fps: 2,   loop: true },
    nuzzle:        { frames: cap([11, 10, 11]),          fps: 3,   loop: true },
    shy:           { frames: cap([0, 1]),                fps: 2,   loop: true },
    wiggle:        { frames: cap([10, 11, 10, 11]),     fps: 5,   loop: true },
    stretch:       { frames: cap([10, 0, 2]),            fps: 2,   loop: false },
    jump_surprise: { frames: cap([10, 2, 12]),           fps: 6,   loop: false },
    roll_over:     { frames: cap([10, 14, 10]),          fps: 2,   loop: false },
    dizzy:         { frames: cap([0, 1, 0, 1]),          fps: 6,   loop: true },
    annoyed:       { frames: cap([10, 0]),               fps: 2,   loop: true },
  };
}

export async function processSpriteSheet(
  imageBuffer: Buffer,
  outputFilename: string,
  options?: { gridCols?: number; gridRows?: number; outputDir?: string },
): Promise<ProcessResult> {
  const cols = options?.gridCols ?? 5;
  const rows = options?.gridRows ?? 5;

  const meta = await sharp(imageBuffer).metadata();
  const imgW = meta.width!, imgH = meta.height!;
  const cellW = Math.floor(imgW / cols), cellH = Math.floor(imgH / rows);

  const { data, info } = await sharp(imageBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixels = Buffer.from(data);
  const allBBoxes: { bbox: BBox; origIdx: number }[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const bbox = findBBox(pixels, info.width, info.channels, c * cellW, r * cellH, cellW, cellH);
      allBBoxes.push({ bbox, origIdx: idx });
    }
  }

  const valid = allBBoxes.filter(f =>
    !f.bbox.empty && f.bbox.width >= MIN_SPRITE_SIZE && f.bbox.height >= MIN_SPRITE_SIZE
  );

  if (valid.length === 0) {
    throw new Error('No valid sprites detected in the image');
  }

  const refH = Math.round(median(valid.map(f => f.bbox.height)));
  const scaled = valid.map(f => {
    const scale = refH / f.bbox.height;
    return { ...f, scaledW: Math.round(f.bbox.width * scale), scaledH: refH, scale };
  });

  const maxScaledW = Math.max(...scaled.map(s => s.scaledW));
  const padding = 8;
  const frameSize = Math.ceil((Math.max(maxScaledW, refH) + padding * 2) / 2) * 2;

  const outCols = Math.min(valid.length, 5);
  const outRows = Math.ceil(valid.length / outCols);
  const outW = outCols * frameSize, outH = outRows * frameSize;

  const composites: { input: Buffer; left: number; top: number }[] = [];

  for (let fi = 0; fi < scaled.length; fi++) {
    const { bbox, origIdx, scaledW, scaledH } = scaled[fi];
    const srcCol = origIdx % cols, srcRow = Math.floor(origIdx / cols);
    const srcLeft = srcCol * cellW + bbox.left;
    const srcTop = srcRow * cellH + bbox.top;

    const { data: sprData, info: sprInfo } = await sharp(imageBuffer)
      .ensureAlpha()
      .extract({ left: srcLeft, top: srcTop, width: bbox.width, height: bbox.height })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const sprPixels = Buffer.from(sprData);
    for (let i = 0; i < sprPixels.length; i += 4) {
      if (sprPixels[i] >= BG_THRESHOLD && sprPixels[i+1] >= BG_THRESHOLD && sprPixels[i+2] >= BG_THRESHOLD) {
        sprPixels[i+3] = 0;
      }
    }

    let buf = await sharp(sprPixels, { raw: { width: sprInfo.width, height: sprInfo.height, channels: 4 } })
      .png().toBuffer();
    buf = await sharp(buf).resize(scaledW, scaledH, { fit: 'fill' }).png().toBuffer();

    const dstCol = fi % outCols, dstRow = Math.floor(fi / outCols);
    const dstLeft = dstCol * frameSize + Math.floor((frameSize - scaledW) / 2);
    const dstTop = dstRow * frameSize + (frameSize - padding - scaledH);

    composites.push({ input: buf, left: Math.max(0, dstLeft), top: Math.max(0, dstTop) });
  }

  const outDir = options?.outputDir ?? path.resolve(process.cwd(), 'public/sprites');
  fs.mkdirSync(outDir, { recursive: true });
  const outputPath = path.join(outDir, outputFilename);

  await sharp({
    create: { width: outW, height: outH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite(composites).png().toFile(outputPath);

  const animations = buildDefaultAnimations(valid.length);
  const config: SpriteSheetConfig = {
    src: `/sprites/${outputFilename}`,
    frameWidth: frameSize,
    frameHeight: frameSize,
    columns: outCols,
    animations,
  };

  return { outputPath, config, frameCount: valid.length, frameSize };
}
