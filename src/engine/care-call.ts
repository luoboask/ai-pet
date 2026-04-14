import type { PetStats, AttentionType } from '@/types/pet';

export interface CareCall {
  type: AttentionType;
  calledAt: number;
  resolved: boolean;
}

const CARE_MISS_WINDOW_MS = 15 * 60 * 1000;

export function detectCareNeed(stats: PetStats, isSick: boolean, poopCount: number): AttentionType {
  if (isSick) return 'sick';
  if (stats.hunger > 60) return 'hungry';
  if (poopCount >= 2) return 'poop';
  if ((stats.cleanliness ?? 80) < 30) return 'dirty';
  if (stats.happiness < 40) return 'sad';
  return null;
}

export function isCareCallExpired(call: CareCall): boolean {
  return !call.resolved && Date.now() - call.calledAt > CARE_MISS_WINDOW_MS;
}

export function getCareCallLabel(type: AttentionType): string {
  const labels: Record<string, string> = {
    hungry: '肚子饿了...',
    sad: '好无聊...',
    dirty: '身上好脏...',
    poop: '需要清理...',
    sick: '不舒服...',
    low_energy: '好累...',
    lonely: '好孤单...',
  };
  return labels[type ?? ''] ?? '';
}

export function getCareCallEmoji(type: AttentionType): string {
  const map: Record<string, string> = {
    hungry: '🍖',
    sad: '🎾',
    sick: '💊',
    dirty: '🛁',
    poop: '🧹',
    low_energy: '💤',
    lonely: '💬',
  };
  return map[type ?? ''] ?? '❗';
}

export function getCareCallAction(type: AttentionType): string {
  const map: Record<string, string> = {
    hungry: '喂食',
    sad: '玩耍',
    sick: '治疗',
    dirty: '洗澡',
    poop: '清理',
    low_energy: '关灯',
    lonely: '聊天',
  };
  return map[type ?? ''] ?? '互动';
}

/**
 * Pet sleep schedule by stage.
 * Returns { wakeHour, sleepHour } for the given stage.
 */
export function getSleepSchedule(stage: string): { wakeHour: number; sleepHour: number } {
  switch (stage) {
    case 'BABY':  return { wakeHour: 8, sleepHour: 20 };
    case 'CHILD': return { wakeHour: 7, sleepHour: 21 };
    case 'TEEN':  return { wakeHour: 7, sleepHour: 22 };
    case 'ADULT': return { wakeHour: 6, sleepHour: 23 };
    default:      return { wakeHour: 7, sleepHour: 21 };
  }
}

export function isPetSleeping(stage: string): boolean {
  const { wakeHour, sleepHour } = getSleepSchedule(stage);
  const hour = new Date().getHours();
  if (sleepHour > wakeHour) {
    return hour >= sleepHour || hour < wakeHour;
  }
  return hour >= sleepHour && hour < wakeHour;
}
