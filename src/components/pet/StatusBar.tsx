'use client';

import type { PetStats } from '@/types/pet';

interface StatusBarProps {
  stats: PetStats;
  compact?: boolean;
}

const STAT_CONFIG: { key: keyof PetStats; filledIcon: string; emptyIcon: string; invert?: boolean }[] = [
  { key: 'hunger', filledIcon: '🍖', emptyIcon: '🦴', invert: true },
  { key: 'happiness', filledIcon: '❤️', emptyIcon: '🤍' },
  { key: 'cleanliness', filledIcon: '🫧', emptyIcon: '💦' },
];

function toHearts(value: number, max = 4): { filled: number; total: number } {
  return { filled: Math.round((value / 100) * max), total: max };
}

export default function StatusBar({ stats }: StatusBarProps) {
  return (
    <div className="flex items-center gap-3">
      {STAT_CONFIG.map(({ key, filledIcon, emptyIcon, invert }) => {
        const raw = stats[key] ?? 50;
        const value = invert ? 100 - raw : raw;
        const { filled, total } = toHearts(value);
        return (
          <div key={key} className="flex items-center gap-0.5">
            {Array.from({ length: total }).map((_, i) => (
              <span key={i} className={`text-xs ${i < filled ? '' : 'opacity-25'} transition-opacity`}>
                {i < filled ? filledIcon : emptyIcon}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}
