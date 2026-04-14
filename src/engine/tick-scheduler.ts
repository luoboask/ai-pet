import { prisma } from '@/lib/db';
import { applyTimeDrift, applyStatsEffect, deriveMood, shouldGetSick, shouldDepart, getAttentionType, calculatePoopGeneration } from './state-machine';
import { decideBehavior } from './behavior-engine';
import { addShortTermMemory, getMemoryContext, consolidateMemories } from './memory-manager';
import { checkEvolution, recordCareSnapshot } from './evolution';
import { detectCareNeed, isCareCallExpired, type CareCall } from './care-call';
import type { PetStats, PetSpecies, PetPersonality, CareSnapshot } from '@/types/pet';

export async function executeTick(petId: string) {
  const pet = await prisma.pet.findUnique({ where: { id: petId } });
  if (!pet) return null;
  if (pet.isDeparted) return { departed: true, stats: JSON.parse(pet.stats), mood: 'sad' as const };

  const now = new Date();
  const lastTick = new Date(pet.lastTickAt);
  const elapsedMinutes = (now.getTime() - lastTick.getTime()) / 60000;

  let stats: PetStats = JSON.parse(pet.stats);
  let isSick = pet.isSick;
  let sickSince = pet.sickSince ? new Date(pet.sickSince) : null;
  let poopCount = pet.poopCount ?? 0;

  const species = (pet.species ?? 'cat') as PetSpecies;

  if (elapsedMinutes > 0.5) {
    const oldHunger = stats.hunger;
    stats = applyTimeDrift(stats, Math.min(elapsedMinutes, 480), isSick, poopCount, pet.lightsOff, species);
    const hungerDecrease = oldHunger - stats.hunger;
    poopCount += calculatePoopGeneration(Math.min(elapsedMinutes, 480), Math.max(0, hungerDecrease));
  }

  // Sickness check
  const wasSick = isSick;
  isSick = shouldGetSick(stats, isSick);
  if (isSick && !wasSick) {
    sickSince = now;
    addShortTermMemory(petId, '感觉不太舒服...身体好像生病了', 'sick');
  }

  // Departure check
  if (shouldDepart(stats, isSick, sickSince)) {
    await prisma.pet.update({
      where: { id: petId },
      data: { isDeparted: true, departedAt: now, stats: JSON.stringify(stats), lastTickAt: now },
    });
    addShortTermMemory(petId, '太难受了...决定去旅行休养', 'sad');
    return {
      departed: true,
      stats,
      mood: 'sad' as const,
      departureMessage: `${pet.name} 觉得太累了，决定去远方旅行休养...也许有一天会回来的。`,
    };
  }

  const mood = deriveMood(stats);
  const personality: PetPersonality = JSON.parse(pet.personality);
  const memories = await getMemoryContext(petId);

  const action = await decideBehavior({
    stats,
    mood,
    personality,
    recentMemories: memories,
    timeOfDay: new Date().toLocaleTimeString('zh-CN'),
    petName: pet.name,
    species,
  });

  // Autonomous effects are intentionally small — player actions should feel impactful
  const actionEffects: Record<string, Partial<PetStats>> = {
    sleep: { energy: 3, hunger: 1 },
    play: { happiness: 2, energy: -2, experience: 1 },
    eat: { hunger: -4, happiness: 1 },
    explore: { curiosity: -8, experience: 3, energy: -5 },
    wander: { curiosity: -1, energy: -1 },
    emote: {},
    speak: {},
    idle: {},
  };

  const effect = actionEffects[action.action] ?? {};
  stats = applyStatsEffect(stats, effect);

  addShortTermMemory(petId, `${action.detail}（${action.thought ?? ''})`, action.mood_expression);

  // ── Care Call system ──────────────────────────────────
  let careMissCount = pet.careMissCount ?? 0;
  let activeCareCall: CareCall | null = null;
  try { activeCareCall = pet.activeCareCall ? JSON.parse(pet.activeCareCall) : null; } catch { /* empty */ }

  if (activeCareCall && isCareCallExpired(activeCareCall)) {
    careMissCount += 1;
    activeCareCall = null;
    stats = applyStatsEffect(stats, { happiness: -5, health: -3 });
    addShortTermMemory(petId, '主人没来...好失望', 'sad');
  }

  let newCareCall: CareCall | null = activeCareCall;
  if (!activeCareCall) {
    const need = detectCareNeed(stats, isSick, poopCount);
    if (need) {
      newCareCall = { type: need, calledAt: Date.now(), resolved: false };
    }
  }

  // Record care quality for evolution branching
  let careHistory: CareSnapshot[] = [];
  try { careHistory = JSON.parse(pet.careHistory || '[]'); } catch { /* empty */ }
  if (Math.random() < 0.3) {
    careHistory.push(recordCareSnapshot(stats));
    if (careHistory.length > 50) careHistory = careHistory.slice(-50);
  }

  const evolution = checkEvolution(stats, pet.stage, careHistory, careMissCount);
  const newStage = evolution.evolved ? evolution.newStage : pet.stage;

  const updateData: Record<string, unknown> = {
    stats: JSON.stringify(stats),
    lastTickAt: now,
    stage: newStage,
    isSick,
    sickSince: isSick ? (sickSince ?? now) : null,
    poopCount,
    careHistory: JSON.stringify(careHistory),
    careMissCount,
    activeCareCall: newCareCall ? JSON.stringify(newCareCall) : null,
  };
  if (evolution.evolved && evolution.careQuality) {
    updateData.careQuality = evolution.careQuality;
  }

  await prisma.pet.update({
    where: { id: petId },
    data: updateData,
  });

  if (evolution.evolved) {
    addShortTermMemory(petId, `进化了！成长为${newStage}！`, 'excited');
  }

  if (Math.random() < 0.1) {
    consolidateMemories(petId).catch(console.error);
  }

  return {
    action,
    stats,
    mood: deriveMood(stats),
    stage: newStage,
    isSick,
    poopCount,
    lightsOff: pet.lightsOff,
    attention: getAttentionType(stats, isSick, poopCount),
    evolved: evolution.evolved,
    evolutionMessage: evolution.message,
    careQuality: evolution.careQuality ?? pet.careQuality ?? 'good',
    careMissCount,
    activeCareCall: newCareCall,
  };
}
