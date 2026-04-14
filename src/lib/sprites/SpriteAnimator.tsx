'use client';

import { useRef, useEffect, useCallback } from 'react';
import type { SpriteAnimationDef, SpriteSheetConfig } from './types';

interface SpriteAnimatorProps {
  config: SpriteSheetConfig;
  animation: string;
  size?: number;
  className?: string;
  onAnimationEnd?: () => void;
}

function resolveFrameList(def: SpriteAnimationDef): number[] {
  if (def.frames && def.frames.length > 0) return def.frames;
  const start = def.startFrame ?? 0;
  const count = def.frameCount ?? 1;
  return Array.from({ length: count }, (_, i) => start + i);
}

function getDpr() {
  return typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
}

export default function SpriteAnimator({
  config,
  animation,
  size = 128,
  className = '',
  onAnimationEnd,
}: SpriteAnimatorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameIndexRef = useRef(0);
  const lastFrameTimeRef = useRef(0);
  const rafRef = useRef<number>(0);

  const aspect = config.frameWidth / config.frameHeight;
  const isSquarish = Math.abs(aspect - 1) < 0.15;
  let cssW: number, cssH: number;
  if (isSquarish) {
    cssW = size;
    cssH = size;
  } else if (aspect < 1) {
    cssH = size;
    cssW = Math.round(size * aspect);
  } else {
    cssW = size;
    cssH = Math.round(size / aspect);
  }

  const getAnimDef = useCallback(
    (name: string): SpriteAnimationDef => {
      return config.animations[name] ?? config.animations['idle'] ?? {
        frames: [0],
        fps: 4,
        loop: true,
      };
    },
    [config.animations],
  );

  const getSourceRect = useCallback(
    (globalFrame: number) => {
      const col = globalFrame % config.columns;
      const row = Math.floor(globalFrame / config.columns);
      return {
        sx: col * config.frameWidth,
        sy: row * config.frameHeight,
        sw: config.frameWidth,
        sh: config.frameHeight,
      };
    },
    [config.columns, config.frameWidth, config.frameHeight],
  );

  useEffect(() => {
    frameIndexRef.current = 0;
    lastFrameTimeRef.current = 0;
  }, [animation]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = getDpr();
    const pxW = Math.round(cssW * dpr);
    const pxH = Math.round(cssH * dpr);
    canvas.width = pxW;
    canvas.height = pxH;

    const img = new Image();
    img.src = config.src;

    const startLoop = () => {
      const animDef = getAnimDef(animation);
      const frameList = resolveFrameList(animDef);
      const frameDuration = 1000 / animDef.fps;

      const drawFrame = () => {
        const globalFrame = frameList[frameIndexRef.current % frameList.length];
        const { sx, sy, sw, sh } = getSourceRect(globalFrame);
        ctx.clearRect(0, 0, pxW, pxH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, pxW, pxH);
      };

      const tick = (timestamp: number) => {
        if (!lastFrameTimeRef.current) {
          lastFrameTimeRef.current = timestamp;
        }

        const elapsed = timestamp - lastFrameTimeRef.current;

        if (elapsed >= frameDuration) {
          lastFrameTimeRef.current = timestamp - (elapsed % frameDuration);

          const nextFrame = frameIndexRef.current + 1;

          if (nextFrame >= frameList.length) {
            if (animDef.loop) {
              frameIndexRef.current = 0;
            } else {
              onAnimationEnd?.();
            }
          } else {
            frameIndexRef.current = nextFrame;
          }

          drawFrame();
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      drawFrame();
      rafRef.current = requestAnimationFrame(tick);
    };

    if (img.complete && img.naturalWidth > 0) {
      startLoop();
    } else {
      img.onload = startLoop;
    }

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [config.src, animation, cssW, cssH, getAnimDef, getSourceRect, onAnimationEnd]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: cssW, height: cssH }}
    />
  );
}
