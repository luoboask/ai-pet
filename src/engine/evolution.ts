import type { PetStats, PetStage, CareSnapshot } from '@/types/pet';

interface EvolutionThreshold {
  requiredExp: number;
  nextStage: PetStage;
  message: string;
}

const EVOLUTION_PATH: Record<string, EvolutionThreshold> = {
  BABY: { requiredExp: 100, nextStage: 'CHILD', message: '宠物从幼年成长为少年了！' },
  CHILD: { requiredExp: 300, nextStage: 'TEEN', message: '宠物从少年成长为青年了！' },
  TEEN: { requiredExp: 600, nextStage: 'ADULT', message: '宠物从青年成长为成年了！' },
};

export type CareQuality = 'excellent' | 'good' | 'poor';

export function evaluateCareQuality(careHistory: CareSnapshot[]): CareQuality {
  if (careHistory.length === 0) return 'good';
  const avg = careHistory.reduce(
    (acc, s) => ({
      happiness: acc.happiness + s.avgHappiness,
      health: acc.health + s.avgHealth,
      affection: acc.affection + s.avgAffection,
    }),
    { happiness: 0, health: 0, affection: 0 }
  );
  const n = careHistory.length;
  const score = (avg.happiness / n + avg.health / n + avg.affection / n) / 3;
  if (score > 65) return 'excellent';
  if (score > 40) return 'good';
  return 'poor';
}

export function recordCareSnapshot(stats: PetStats): CareSnapshot {
  return {
    timestamp: Date.now(),
    avgHappiness: stats.happiness,
    avgHealth: stats.health,
    avgAffection: stats.affection,
  };
}

export function checkEvolution(
  stats: PetStats,
  currentStage: string,
  careHistory?: CareSnapshot[],
  careMissCount = 0,
): { evolved: boolean; newStage: string; message?: string; careQuality?: CareQuality } {
  const threshold = EVOLUTION_PATH[currentStage];
  if (!threshold) {
    return { evolved: false, newStage: currentStage };
  }

  if (stats.experience >= threshold.requiredExp) {
    let quality = evaluateCareQuality(careHistory ?? []);
    // Care miss degrades evolution quality
    if (careMissCount >= 10) quality = 'poor';
    else if (careMissCount >= 5 && quality === 'excellent') quality = 'good';
    const qualityLabel = quality === 'excellent' ? '✨ 华丽' : quality === 'good' ? '普通' : '顽强';
    return {
      evolved: true,
      newStage: threshold.nextStage,
      message: `宠物${qualityLabel}地成长为${getStageLabel(threshold.nextStage)}了！`,
      careQuality: quality,
    };
  }

  return { evolved: false, newStage: currentStage };
}

export function getStageLabel(stage: string): string {
  const labels: Record<string, string> = {
    BABY: '幼年',
    CHILD: '少年',
    TEEN: '青年',
    ADULT: '成年',
  };
  return labels[stage] ?? stage;
}

export function getExpToNextStage(stats: PetStats, currentStage: string): number | null {
  const threshold = EVOLUTION_PATH[currentStage];
  if (!threshold) return null;
  return Math.max(0, threshold.requiredExp - stats.experience);
}
