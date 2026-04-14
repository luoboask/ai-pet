/**
 * Generates a simple test sprite sheet PNG to verify the animation pipeline.
 *
 * Creates a 4-column x 7-row grid (28 frames) at 64x64 per frame.
 * Each frame draws a colored circle with a frame number label,
 * grouped by animation name so you can visually verify switching.
 *
 * Usage: npx tsx scripts/generate-test-sprite.ts
 * Output: public/sprites/test-sheet.png
 */

import * as fs from 'fs';
import * as path from 'path';

interface AnimRange {
  name: string;
  color: string;
  startFrame: number;
  frameCount: number;
}

const FRAME_SIZE = 64;
const COLUMNS = 4;
const ANIMS: AnimRange[] = [
  { name: 'idle',         color: '#4CAF50', startFrame: 0,  frameCount: 4 },
  { name: 'walk',         color: '#2196F3', startFrame: 4,  frameCount: 4 },
  { name: 'eat',          color: '#FF9800', startFrame: 8,  frameCount: 4 },
  { name: 'sleep',        color: '#9C27B0', startFrame: 12, frameCount: 2 },
  { name: 'happy',        color: '#FFEB3B', startFrame: 14, frameCount: 4 },
  { name: 'sad',          color: '#607D8B', startFrame: 18, frameCount: 2 },
  { name: 'explore_out',  color: '#E91E63', startFrame: 20, frameCount: 4 },
  { name: 'explore_back', color: '#00BCD4', startFrame: 24, frameCount: 4 },
];

const TOTAL_FRAMES = 28;
const ROWS = Math.ceil(TOTAL_FRAMES / COLUMNS);

function getAnimForFrame(frame: number): AnimRange | undefined {
  return ANIMS.find(a => frame >= a.startFrame && frame < a.startFrame + a.frameCount);
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 0xff, g: (n >> 8) & 0xff, b: n & 0xff };
}

async function main() {
  let sharp: typeof import('sharp');
  try {
    sharp = (await import('sharp')).default;
  } catch {
    console.error('Error: sharp is not installed. Run: npm install -D sharp');
    process.exit(1);
  }

  const width = COLUMNS * FRAME_SIZE;
  const height = ROWS * FRAME_SIZE;

  const svgFrames: string[] = [];

  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    const col = frame % COLUMNS;
    const row = Math.floor(frame / COLUMNS);
    const cx = col * FRAME_SIZE + FRAME_SIZE / 2;
    const cy = row * FRAME_SIZE + FRAME_SIZE / 2;

    const anim = getAnimForFrame(frame);
    const color = anim?.color ?? '#999';
    const { r, g, b } = hexToRgb(color);

    const localIdx = anim ? frame - anim.startFrame : frame;
    const radiusOffset = localIdx * 2;
    const radius = 20 + radiusOffset;

    svgFrames.push(`
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color}" opacity="0.85" />
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="2" />
      <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="14" font-weight="bold"
            fill="${(r * 0.299 + g * 0.587 + b * 0.114) > 150 ? '#333' : '#fff'}">${frame}</text>
    `);
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="${width}" height="${height}" fill="transparent" />
    ${/* Grid lines for visual clarity */ ''}
    ${Array.from({ length: ROWS + 1 }, (_, i) =>
      `<line x1="0" y1="${i * FRAME_SIZE}" x2="${width}" y2="${i * FRAME_SIZE}" stroke="#ddd" stroke-width="1" />`
    ).join('\n')}
    ${Array.from({ length: COLUMNS + 1 }, (_, i) =>
      `<line x1="${i * FRAME_SIZE}" y1="0" x2="${i * FRAME_SIZE}" y2="${height}" stroke="#ddd" stroke-width="1" />`
    ).join('\n')}
    ${svgFrames.join('\n')}
  </svg>`;

  const outDir = path.resolve(process.cwd(), 'public/sprites');
  fs.mkdirSync(outDir, { recursive: true });

  const outPath = path.join(outDir, 'test-sheet.png');
  await sharp(Buffer.from(svg)).png().toFile(outPath);

  console.log(`Test sprite sheet generated: ${outPath}`);
  console.log(`Size: ${width}x${height} (${COLUMNS} cols x ${ROWS} rows, ${FRAME_SIZE}px per frame)`);
  console.log(`Total frames: ${TOTAL_FRAMES}`);
  console.log('\nAnimation map:');
  for (const a of ANIMS) {
    console.log(`  ${a.name.padEnd(14)} frames ${a.startFrame}-${a.startFrame + a.frameCount - 1} (${a.frameCount} frames) [${a.color}]`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
