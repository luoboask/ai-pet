/**
 * Full pipeline: detect actual grid → extract cells → clean → stitch.
 * Auto-detects grid lines in each image instead of assuming fixed layout.
 *
 * Run: npx tsx scripts/rebuild-anim-sheets.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';

const DIR = path.join(process.cwd(), 'public', 'sprites', 'adopt');
const ANIM_DIR = path.join(DIR, 'anim');
const TARGET_COLS = 6; // how many frames per animation row we want
const TARGET_ROWS = 4; // how many animation rows we want

function isBackground(r: number, g: number, b: number): boolean {
  const min = Math.min(r, g, b);
  const max = Math.max(r, g, b);
  const colorSpread = max - min;
  if (min >= 245 && colorSpread < 12) return true;
  if (min >= 235 && colorSpread < 8) return true;
  return false;
}

/**
 * Detect grid line positions by finding rows/columns where most pixels
 * are background-like (white/light gray).
 */
function detectGridLines(px: Buffer, w: number, h: number) {
  // Find horizontal grid lines (rows where most pixels are background)
  const hLines: number[] = [];
  for (let y = 0; y < h; y++) {
    let bgCount = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const min = Math.min(r, g, b);
      if (min >= 220) bgCount++;
    }
    if (bgCount > w * 0.85) hLines.push(y);
  }

  // Find vertical grid lines (columns where most pixels are background)
  const vLines: number[] = [];
  for (let x = 0; x < w; x++) {
    let bgCount = 0;
    for (let y = 0; y < h; y++) {
      const i = (y * w + x) * 4;
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const min = Math.min(r, g, b);
      if (min >= 220) bgCount++;
    }
    if (bgCount > h * 0.85) vLines.push(x);
  }

  return { hLines, vLines };
}

/**
 * Group continuous line positions into bands, return center positions.
 */
function groupLines(lines: number[], totalSize: number): number[] {
  if (lines.length === 0) return [];

  const bands: { start: number; end: number }[] = [];
  let start = lines[0], end = lines[0];

  for (let i = 1; i < lines.length; i++) {
    if (lines[i] <= end + 3) {
      end = lines[i];
    } else {
      bands.push({ start, end });
      start = lines[i];
      end = lines[i];
    }
  }
  bands.push({ start, end });

  // Only keep interior bands (not at edges)
  return bands
    .filter(b => b.start > 10 && b.end < totalSize - 10)
    .map(b => Math.floor((b.start + b.end) / 2));
}

/**
 * From grid line centers, compute cell boundaries.
 */
function computeCells(dividers: number[], totalSize: number, minCount: number): { start: number; end: number }[] {
  const boundaries = [0, ...dividers, totalSize];
  const cells: { start: number; end: number }[] = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i] + (i > 0 ? 3 : 0);
    const end = boundaries[i + 1] - (i < boundaries.length - 2 ? 3 : 0);
    if (end - start > 20) {
      cells.push({ start, end });
    }
  }

  return cells;
}

/**
 * Keep only the largest connected foreground region.
 * Removes bleed from adjacent cells.
 */
function keepLargestBlob(px: Buffer, w: number, h: number) {
  const labels = new Int32Array(w * h);
  let nextLabel = 1;

  function isFg(x: number, y: number) {
    if (x < 0 || x >= w || y < 0 || y >= h) return false;
    return px[(y * w + x) * 4 + 3] > 20;
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (labels[y * w + x] || !isFg(x, y)) continue;
      const label = nextLabel++;
      const stack: [number, number][] = [[x, y]];
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        const idx = cy * w + cx;
        if (labels[idx]) continue;
        if (!isFg(cx, cy)) continue;
        labels[idx] = label;
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && !labels[ny * w + nx]) {
            stack.push([nx, ny]);
          }
        }
      }
    }
  }

  const areas = new Map<number, number>();
  for (let i = 0; i < labels.length; i++) {
    if (labels[i]) areas.set(labels[i], (areas.get(labels[i]) ?? 0) + 1);
  }

  if (areas.size <= 1) return;

  let maxLabel = 0, maxArea = 0;
  for (const [label, area] of areas) {
    if (area > maxArea) { maxLabel = label; maxArea = area; }
  }

  for (let i = 0; i < labels.length; i++) {
    if (labels[i] && labels[i] !== maxLabel) {
      const area = areas.get(labels[i]) ?? 0;
      if (area < maxArea * 0.25) {
        px[i * 4 + 3] = 0;
      }
    }
  }
}

async function processSheet(filename: string) {
  const id = filename.replace('-anim.png', '');
  const outDir = path.join(ANIM_DIR, id);
  fs.mkdirSync(outDir, { recursive: true });

  const buf = fs.readFileSync(path.join(DIR, filename));
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const px = Buffer.from(data);

  // Step 1: Detect actual grid
  const { hLines, vLines } = detectGridLines(px, w, h);
  const hDividers = groupLines(hLines, h);
  const vDividers = groupLines(vLines, w);

  let rowCells = computeCells(hDividers, h, TARGET_ROWS);
  let colCells = computeCells(vDividers, w, TARGET_COLS);

  let actualRows = rowCells.length;
  let actualCols = colCells.length;

  console.log(`  Auto-detect: ${actualCols}×${actualRows} (dividers: v=${vDividers.length}, h=${hDividers.length})`);

  // Sanity check: if grid seems wrong, fall back to fixed layout
  const colsOk = actualCols >= 5 && actualCols <= 8;
  const rowsOk = actualRows >= 3 && actualRows <= 6;

  if (!colsOk || !rowsOk) {
    console.log(`  ⚠️  Grid unreliable, falling back to fixed 6×4`);
    const fixedCellW = Math.floor(w / 6);
    const fixedCellH = Math.floor(h / 4);
    colCells = Array.from({ length: 6 }, (_, i) => ({
      start: i * fixedCellW + 4,
      end: (i + 1) * fixedCellW - 4,
    }));
    rowCells = Array.from({ length: 4 }, (_, i) => ({
      start: i * fixedCellH + 6,
      end: (i + 1) * fixedCellH - 6,
    }));
    actualCols = 6;
    actualRows = 4;
  }

  // Step 2: Extract cells (take up to TARGET_COLS from each row, up to TARGET_ROWS rows)
  const useCols = Math.min(actualCols, TARGET_COLS);
  const useRows = Math.min(actualRows, TARGET_ROWS);

  interface CellResult {
    px: Buffer; w: number; h: number;
    box: { l: number; t: number; r: number; b: number };
  }
  const cellResults: CellResult[] = [];

  for (let row = 0; row < useRows; row++) {
    for (let col = 0; col < useCols; col++) {
      const left = colCells[col].start;
      const top = rowCells[row].start;
      const cellW = colCells[col].end - left;
      const cellH = rowCells[row].end - top;

      const { data: cellData, info: cellInfo } = await sharp(buf)
        .extract({ left, top, width: cellW, height: cellH })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const cellPx = Buffer.from(cellData);

      // Background removal
      for (let i = 0; i < cellPx.length; i += 4) {
        if (isBackground(cellPx[i], cellPx[i + 1], cellPx[i + 2])) {
          cellPx[i + 3] = 0;
        }
      }

      // Edge cleanup (grid line remnants)
      const EDGE = 6;
      for (let y = 0; y < cellH; y++) {
        for (let x = 0; x < cellW; x++) {
          if (x >= EDGE && x < cellW - EDGE && y >= EDGE && y < cellH - EDGE) continue;
          const i = (y * cellW + x) * 4;
          if (cellPx[i + 3] === 0) continue;
          const r = cellPx[i], g = cellPx[i + 1], b = cellPx[i + 2];
          const spread = Math.max(r, g, b) - Math.min(r, g, b);
          if (spread < 35 && (r + g + b) / 3 > 100) {
            cellPx[i + 3] = 0;
          }
        }
      }

      // Remove small blobs from adjacent cells
      keepLargestBlob(cellPx, cellW, cellH);

      // Find bounding box
      let minX = cellW, maxX = 0, minY = cellH, maxY = 0;
      let hasContent = false;
      for (let y = 0; y < cellH; y++) {
        for (let x = 0; x < cellW; x++) {
          if (cellPx[(y * cellW + x) * 4 + 3] > 20) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            hasContent = true;
          }
        }
      }

      cellResults.push({
        px: cellPx, w: cellW, h: cellH,
        box: hasContent ? { l: minX, t: minY, r: maxX, b: maxY } : { l: 0, t: 0, r: 0, b: 0 },
      });
    }

    // Pad with empty cells if actual columns < TARGET_COLS
    for (let col = useCols; col < TARGET_COLS; col++) {
      cellResults.push({
        px: Buffer.alloc(4), w: 1, h: 1,
        box: { l: 0, t: 0, r: 0, b: 0 },
      });
    }
  }

  // Pad with empty rows if actual rows < TARGET_ROWS
  for (let row = useRows; row < TARGET_ROWS; row++) {
    for (let col = 0; col < TARGET_COLS; col++) {
      cellResults.push({
        px: Buffer.alloc(4), w: 1, h: 1,
        box: { l: 0, t: 0, r: 0, b: 0 },
      });
    }
  }

  // Step 3: Find max content size
  let maxCW = 0, maxCH = 0;
  for (const c of cellResults) {
    const cw = c.box.r - c.box.l + 1;
    const ch = c.box.b - c.box.t + 1;
    if (cw > maxCW) maxCW = cw;
    if (ch > maxCH) maxCH = ch;
  }

  const pad = 6;
  const frameW = maxCW + pad * 2;
  const frameH = maxCH + pad * 2;

  // Step 4: Save individual frames and build sheet
  const sheetW = frameW * TARGET_COLS;
  const sheetH = frameH * TARGET_ROWS;
  const sheet = Buffer.alloc(sheetW * sheetH * 4);

  for (let i = 0; i < cellResults.length; i++) {
    const c = cellResults[i];
    const { l, t, r, b } = c.box;
    const cw = r - l + 1;
    const ch = b - t + 1;
    if (cw <= 1 || ch <= 1) continue;

    // Center horizontally, bottom-align
    const canvas = Buffer.alloc(frameW * frameH * 4);
    const offX = Math.floor((frameW - cw) / 2);
    const offY = frameH - ch - pad;

    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const srcIdx = ((y + t) * c.w + (x + l)) * 4;
        const dstIdx = ((y + offY) * frameW + (x + offX)) * 4;
        canvas[dstIdx] = c.px[srcIdx];
        canvas[dstIdx + 1] = c.px[srcIdx + 1];
        canvas[dstIdx + 2] = c.px[srcIdx + 2];
        canvas[dstIdx + 3] = c.px[srcIdx + 3];
      }
    }

    // Save frame
    await sharp(canvas, { raw: { width: frameW, height: frameH, channels: 4 } })
      .png()
      .toFile(path.join(outDir, `${i}.png`));

    // Copy to sheet
    const col = i % TARGET_COLS;
    const row = Math.floor(i / TARGET_COLS);
    const sOffX = col * frameW;
    const sOffY = row * frameH;

    for (let y = 0; y < frameH; y++) {
      for (let x = 0; x < frameW; x++) {
        const srcIdx = (y * frameW + x) * 4;
        const dstIdx = ((y + sOffY) * sheetW + (x + sOffX)) * 4;
        sheet[dstIdx] = canvas[srcIdx];
        sheet[dstIdx + 1] = canvas[srcIdx + 1];
        sheet[dstIdx + 2] = canvas[srcIdx + 2];
        sheet[dstIdx + 3] = canvas[srcIdx + 3];
      }
    }
  }

  const sheetFile = `${id}-sheet.png`;
  await sharp(sheet, { raw: { width: sheetW, height: sheetH, channels: 4 } })
    .png()
    .toFile(path.join(DIR, sheetFile));

  console.log(`  ✅ ${sheetFile} (${sheetW}×${sheetH}, frame: ${frameW}×${frameH}, used: ${useCols}×${useRows})`);
  return { id, cellW: frameW, cellH: frameH };
}

async function main() {
  const rawFiles = fs.readdirSync(DIR).filter(f =>
    f.endsWith('-anim.png') && !f.includes('-clean') && !f.includes('-sheet')
  );

  console.log(`\n🔧 Processing ${rawFiles.length} animation sheets (auto-grid detection)\n`);

  const results: { id: string; cellW: number; cellH: number }[] = [];
  for (const f of rawFiles) {
    console.log(`\n── ${f.replace('-anim.png', '')} ──`);
    results.push(await processSheet(f));
  }

  // Write manifest
  const manifest: Record<string, { cellW: number; cellH: number }> = {};
  for (const r of results) {
    manifest[r.id] = { cellW: r.cellW, cellH: r.cellH };
  }
  fs.writeFileSync(path.join(DIR, 'sheet-manifest.json'), JSON.stringify(manifest, null, 2));

  console.log('\n📋 Manifest:');
  for (const r of results) console.log(`  ${r.id}: ${r.cellW}×${r.cellH}`);
  console.log('\n✅ Done\n');

  // Cleanup
  try { fs.unlinkSync(path.join(DIR, '_debug-gray-row1.png')); } catch {}
}

main().catch(console.error);
