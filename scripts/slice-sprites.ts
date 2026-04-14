/**
 * Sprite Sheet Slicer
 *
 * Takes a sprite sheet PNG and a JSON config, slices it into individual
 * frame files, and generates a TypeScript sprite-config entry.
 *
 * Usage:
 *   npx tsx scripts/slice-sprites.ts <input.png> [options]
 *
 * Options:
 *   --frame-width   Width of each frame in px   (default: 64)
 *   --frame-height  Height of each frame in px  (default: 64)
 *   --columns       Frames per row              (default: auto-detect)
 *   --species       Species name for config      (default: derived from filename)
 *   --out-dir       Output directory             (default: public/sprites)
 *   --config        JSON animation map file      (optional)
 *
 * The --config JSON file format:
 *   {
 *     "idle":  { "startFrame": 0,  "frameCount": 4, "fps": 3,   "loop": true },
 *     "walk":  { "startFrame": 4,  "frameCount": 4, "fps": 6,   "loop": true },
 *     ...
 *   }
 */

import * as fs from 'fs';
import * as path from 'path';

interface AnimDef {
  startFrame: number;
  frameCount: number;
  fps: number;
  loop: boolean;
}

interface SliceOptions {
  inputPath: string;
  frameWidth: number;
  frameHeight: number;
  columns: number | null;
  species: string;
  outDir: string;
  configPath: string | null;
}

function parseArgs(): SliceOptions {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === '--help') {
    console.log(`
Sprite Sheet Slicer

Usage:
  npx tsx scripts/slice-sprites.ts <input.png> [options]

Options:
  --frame-width   Width of each frame in px   (default: 64)
  --frame-height  Height of each frame in px  (default: 64)
  --columns       Frames per row              (default: auto-detect from image width)
  --species       Species name for config     (default: derived from filename)
  --out-dir       Output directory            (default: public/sprites)
  --config        JSON animation map file     (optional)
`);
    process.exit(0);
  }

  const inputPath = args[0];
  let frameWidth = 64;
  let frameHeight = 64;
  let columns: number | null = null;
  let species = path.basename(inputPath, path.extname(inputPath)).replace(/-sheet$/, '');
  let outDir = path.resolve(process.cwd(), 'public/sprites');
  let configPath: string | null = null;

  for (let i = 1; i < args.length; i += 2) {
    const val = args[i + 1];
    switch (args[i]) {
      case '--frame-width':  frameWidth = parseInt(val, 10); break;
      case '--frame-height': frameHeight = parseInt(val, 10); break;
      case '--columns':      columns = parseInt(val, 10); break;
      case '--species':      species = val; break;
      case '--out-dir':      outDir = path.resolve(process.cwd(), val); break;
      case '--config':       configPath = path.resolve(process.cwd(), val); break;
    }
  }

  return { inputPath: path.resolve(process.cwd(), inputPath), frameWidth, frameHeight, columns, species, outDir, configPath };
}

async function main() {
  const opts = parseArgs();

  let sharp: typeof import('sharp');
  try {
    sharp = (await import('sharp')).default;
  } catch {
    console.error('Error: sharp is not installed. Run: npm install -D sharp');
    process.exit(1);
  }

  if (!fs.existsSync(opts.inputPath)) {
    console.error(`Error: Input file not found: ${opts.inputPath}`);
    process.exit(1);
  }

  const image = sharp(opts.inputPath);
  const metadata = await image.metadata();

  if (!metadata.width || !metadata.height) {
    console.error('Error: Could not read image dimensions');
    process.exit(1);
  }

  const columns = opts.columns ?? Math.floor(metadata.width / opts.frameWidth);
  const rows = Math.floor(metadata.height / opts.frameHeight);
  const totalFrames = columns * rows;

  console.log(`Image: ${metadata.width}x${metadata.height}`);
  console.log(`Frame size: ${opts.frameWidth}x${opts.frameHeight}`);
  console.log(`Grid: ${columns} columns x ${rows} rows = ${totalFrames} frames`);

  const speciesDir = path.join(opts.outDir, opts.species);
  fs.mkdirSync(speciesDir, { recursive: true });

  // Copy the original sheet
  const sheetDest = path.join(opts.outDir, `${opts.species}-sheet.png`);
  fs.copyFileSync(opts.inputPath, sheetDest);
  console.log(`\nCopied sprite sheet to: ${sheetDest}`);

  // Slice individual frames
  console.log(`\nSlicing ${totalFrames} frames...`);
  for (let frame = 0; frame < totalFrames; frame++) {
    const col = frame % columns;
    const row = Math.floor(frame / columns);

    const framePath = path.join(speciesDir, `frame-${String(frame).padStart(3, '0')}.png`);
    await sharp(opts.inputPath)
      .extract({
        left: col * opts.frameWidth,
        top: row * opts.frameHeight,
        width: opts.frameWidth,
        height: opts.frameHeight,
      })
      .toFile(framePath);
  }
  console.log(`Saved ${totalFrames} frames to: ${speciesDir}/`);

  // Load or generate animation config
  let animations: Record<string, AnimDef> = {};
  if (opts.configPath && fs.existsSync(opts.configPath)) {
    animations = JSON.parse(fs.readFileSync(opts.configPath, 'utf-8'));
    console.log(`\nLoaded animation config from: ${opts.configPath}`);
  } else {
    animations = {
      idle:  { startFrame: 0, frameCount: Math.min(4, totalFrames), fps: 3, loop: true },
    };
    console.log(`\nNo --config provided. Generated default animation map (idle only).`);
  }

  // Generate TypeScript config snippet
  const sheetRelPath = `/sprites/${opts.species}-sheet.png`;
  const tsSnippet = `
// Add this to src/assets/sprites/sprite-config.ts SPRITE_SHEET_CONFIGS:
//
// import { createSpriteConfig } from './sprite-config';
//
// ${opts.species}: createSpriteConfig('${sheetRelPath}', {
//   frameWidth: ${opts.frameWidth},
//   frameHeight: ${opts.frameHeight},
//   columns: ${columns},
//   animations: ${JSON.stringify(animations, null, 4).replace(/\n/g, '\n//   ')},
// }),
`.trim();

  console.log(`\n${tsSnippet}`);

  const snippetPath = path.join(speciesDir, 'config-snippet.txt');
  fs.writeFileSync(snippetPath, tsSnippet);
  console.log(`\nConfig snippet saved to: ${snippetPath}`);
  console.log('\nDone!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
