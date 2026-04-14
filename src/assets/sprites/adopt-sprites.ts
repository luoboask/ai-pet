/**
 * Adoption template sprite sheet registry.
 * Uses cleaned 6×4 animation sheets with per-template cell dimensions.
 *
 * Frame layout (sequential animation cycles):
 *   Row 0 (frames 0-5):   Idle breathing loop
 *   Row 1 (frames 6-11):  Walk cycle loop
 *   Row 2 (frames 12-17): Happy/excited cycle
 *   Row 3 (frames 18-23): Sleep/rest cycle
 */
import type { SpriteSheetConfig, SpriteAnimationDef } from '@/lib/sprites/types';

const ANIMS: Record<string, SpriteAnimationDef> = {
  idle:         { frames: [0, 1, 2, 3, 4, 5],           fps: 3, loop: true },
  walk:         { frames: [6, 7, 8, 9, 10, 11],         fps: 5, loop: true },
  run:          { frames: [6, 7, 8, 9, 10, 11],         fps: 7, loop: true },
  happy:        { frames: [12, 13, 14, 15, 16, 17],     fps: 4, loop: true },
  celebrate:    { frames: [12, 13, 14, 15, 16, 17],     fps: 5, loop: true },
  eat:          { frames: [0, 1, 2, 1, 0, 3],           fps: 3, loop: true },
  sleep:        { frames: [18, 19, 20, 21, 22, 23],     fps: 1.5, loop: true },
  sad:          { frames: [18, 19, 18, 19],              fps: 1.5, loop: true },
  sick:         { frames: [18, 19, 20, 19],              fps: 1, loop: true },
  stretch:      { frames: [0, 1, 2, 3, 4, 5, 12, 13],  fps: 3, loop: false },
  shy:          { frames: [0, 1, 0, 5, 0],              fps: 2, loop: false },
  wiggle:       { frames: [12, 13, 14, 13, 12],         fps: 4, loop: false },
  happy_squint: { frames: [12, 13, 14, 15],             fps: 3, loop: true },
  nuzzle:       { frames: [0, 6, 7, 6, 0],              fps: 3, loop: false },
  roll_over:    { frames: [12, 13, 14, 15, 16, 17, 0],  fps: 4, loop: false },
  purr:         { frames: [0, 1, 2, 1],                  fps: 2, loop: true },
  thinking:     { frames: [0, 5, 4, 3, 0],               fps: 2, loop: true },
  sniffing:     { frames: [0, 6, 0, 6, 0],              fps: 3, loop: false },
  peeking:      { frames: [0, 1, 2, 3, 2, 1, 0],       fps: 2, loop: false },
  bored:        { frames: [0, 5, 4, 5, 0],               fps: 1.5, loop: true },
  dreamy:       { frames: [18, 19, 20, 19, 18],         fps: 1, loop: true },
  bath:         { frames: [12, 13, 14, 15, 16, 17],   fps: 3, loop: true },
  poop:         { frames: [18, 19, 18, 0],             fps: 2, loop: false },
  clean:        { frames: [12, 13, 14, 13, 12, 0],    fps: 4, loop: false },
};

const TEMPLATES: Record<string, { cellW: number; cellH: number }> = {
  'adopt-cat-orange':  { cellW: 153, cellH: 300 },
  'adopt-cat-black':   { cellW: 141, cellH: 222 },
  'adopt-cat-white':   { cellW: 149, cellH: 202 },
  'adopt-dog-golden':  { cellW: 156, cellH: 225 },
  'adopt-dog-cream':   { cellW: 151, cellH: 289 },
  'adopt-dog-gray':    { cellW: 154, cellH: 220 },
  'adopt-ai-star':     { cellW: 151, cellH: 249 },
  'adopt-ai-bubble':   { cellW: 136, cellH: 174 },
  'adopt-ai-cloud':    { cellW: 143, cellH: 200 },
  'adopt-ai-ink':      { cellW: 147, cellH: 269 },
};

const configCache = new Map<string, SpriteSheetConfig>();

export function getAdoptSpriteConfig(templateId: string): SpriteSheetConfig | null {
  const tmpl = TEMPLATES[templateId];
  if (!tmpl) return null;

  const cached = configCache.get(templateId);
  if (cached) return cached;

  const config: SpriteSheetConfig = {
    src: `/sprites/adopt/${templateId}-sheet.png`,
    frameWidth: tmpl.cellW,
    frameHeight: tmpl.cellH,
    columns: 6,
    animations: ANIMS,
  };

  configCache.set(templateId, config);
  return config;
}

export function hasAdoptSprite(templateId: string): boolean {
  return templateId in TEMPLATES;
}

export function getAdoptPortrait(templateId: string): string | null {
  if (!hasAdoptSprite(templateId)) return null;
  return `/sprites/adopt/${templateId}-portrait.png`;
}
