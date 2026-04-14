'use client';

import PetSVG from './PetSVG';
import { SpriteAnimator } from '@/lib/sprites';
import { getSpriteConfig, resolveAnimation } from '@/assets/sprites/sprite-config';
import { getAdoptSpriteConfig } from '@/assets/sprites/adopt-sprites';
import type { PetSpecies, PetStage, Mood, PetAppearanceConfig } from '@/types/pet';

interface PetDisplayProps {
  animation: string;
  species?: PetSpecies;
  palette?: { primary: string; secondary: string; accent: string };
  appearance?: PetAppearanceConfig & { templateId?: string };
  size?: number;
  className?: string;
  stage?: PetStage;
  isSick?: boolean;
  careQuality?: 'excellent' | 'good' | 'poor';
  mood?: Mood;
}

export default function PetDisplay({
  animation,
  species = 'cat',
  palette,
  appearance,
  size = 128,
  className = '',
  stage,
  isSick,
  careQuality,
  mood,
}: PetDisplayProps) {
  const templateId = appearance?.templateId;
  const effectiveAnim = isSick ? 'sick' : animation;

  if (templateId) {
    const adoptConfig = getAdoptSpriteConfig(templateId);
    if (adoptConfig) {
      const resolvedAnim = adoptConfig.animations[effectiveAnim]
        ? effectiveAnim
        : 'idle';
      return (
        <SpriteAnimator
          config={adoptConfig}
          animation={resolvedAnim}
          size={size}
          className={className}
        />
      );
    }
  }

  const spriteConfig = getSpriteConfig(species);
  const resolved = resolveAnimation(effectiveAnim, spriteConfig);

  if (spriteConfig) {
    return (
      <SpriteAnimator
        config={spriteConfig}
        animation={resolved}
        size={size}
        className={className}
      />
    );
  }

  return (
    <PetSVG
      animation={resolved}
      species={species}
      palette={palette}
      appearance={appearance}
      size={size}
      className={className}
      stage={stage}
      isSick={isSick}
      careQuality={careQuality}
      mood={mood}
    />
  );
}
