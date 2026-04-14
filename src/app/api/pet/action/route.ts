import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { applyStatsEffect, deriveMood, MEAL_EFFECT, PLAY_EFFECT, BATH_EFFECT } from '@/engine/state-machine';
import { addShortTermMemory } from '@/engine/memory-manager';
import { checkEvolution } from '@/engine/evolution';
import type { PetStats } from '@/types/pet';

const ACTION_EFFECTS: Record<string, { effect: Partial<PetStats>; memory: string }> = {
  feed: { effect: MEAL_EFFECT, memory: '主人喂了好吃的饭！' },
  play: { effect: PLAY_EFFECT, memory: '和主人一起玩耍了！' },
  bath: { effect: BATH_EFFECT, memory: '主人给我洗了个舒服的澡！' },
};

export async function POST(request: NextRequest) {
  const { userId, action, statsEffect } = await request.json();

  if (!userId || !action) {
    return NextResponse.json({ error: '缺少参数' }, { status: 400 });
  }

  const pet = await prisma.pet.findFirst({ where: { ownerId: userId } });
  if (!pet) {
    return NextResponse.json({ error: '未找到宠物' }, { status: 404 });
  }

  let stats: PetStats = JSON.parse(pet.stats);

  const preset = ACTION_EFFECTS[action];
  if (preset) {
    stats = applyStatsEffect(stats, preset.effect);
    addShortTermMemory(pet.id, preset.memory, 'happy');
  } else if (statsEffect) {
    stats = applyStatsEffect(stats, statsEffect);
    addShortTermMemory(pet.id, `被主人${action === 'touch' ? '摸了摸' : '互动了'}`, 'happy');
  }

  const evolution = checkEvolution(stats, pet.stage);
  const newStage = evolution.evolved ? evolution.newStage : pet.stage;

  // Resolve active care call if the action matches
  const careCallActions: Record<string, string[]> = {
    hungry: ['feed'], sad: ['play'], dirty: ['bath'], poop: ['clean'],
    sick: ['heal'], low_energy: ['light'], lonely: ['touch', 'chat'],
  };
  let activeCareCall = null;
  try { activeCareCall = pet.activeCareCall ? JSON.parse(pet.activeCareCall) : null; } catch { /* empty */ }
  const resolvedCareCall = activeCareCall && careCallActions[activeCareCall.type]?.includes(action);

  const poopInc = action === 'feed' ? 1 : 0;
  await prisma.pet.update({
    where: { id: pet.id },
    data: {
      stats: JSON.stringify(stats),
      stage: newStage,
      ...(poopInc > 0 ? { poopCount: { increment: poopInc } } : {}),
      ...(resolvedCareCall ? { activeCareCall: null } : {}),
    },
  });

  if (evolution.evolved) {
    addShortTermMemory(pet.id, `进化了！从${pet.stage}成长为${newStage}！`, 'excited');
  }

  return NextResponse.json({
    stats,
    mood: deriveMood(stats),
    stage: newStage,
    evolved: evolution.evolved,
    evolutionMessage: evolution.message,
  });
}
