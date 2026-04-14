export interface SpriteAnimationDef {
  /** Contiguous mode: first frame index in the sheet */
  startFrame?: number;
  /** Contiguous mode: number of consecutive frames */
  frameCount?: number;
  /**
   * Non-contiguous mode: explicit list of frame indices in the sheet.
   * When provided, startFrame/frameCount are ignored.
   * Useful for AI-generated sheets where poses are scattered.
   */
  frames?: number[];
  fps: number;
  loop: boolean;
}

export interface SpriteSheetConfig {
  src: string;
  frameWidth: number;
  frameHeight: number;
  columns: number;
  animations: Record<string, SpriteAnimationDef>;
}
