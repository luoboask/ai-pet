import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { applyStatsEffect, deriveMood, SNACK_EFFECT, shouldGetSick } from '@/engine/state-machine';
import { addShortTermMemory } from '@/engine/memory-manager';
import type { PetStats } from '@/types/pet';

const MAX_DAILY_SNACKS = 3;

export async function POST(request: NextRequest) {
  const { userId } = await request.json();
  if (!userId) return NextResponse.json({ error: '缺少参数' }, { status: 400 });

  const pet = await prisma.pet.findFirst({ where: { ownerId: userId } });
  if (!pet) return NextResponse.json({ error: '未找到宠物' }, { status: 404 });

  const today = new Date().toDateString();
  let snackCount = pet.snackCount ?? 0;
  if ((pet.snackDate ?? '') !== today) snackCount = 0;

  let stats: PetStats = JSON.parse(pet.stats);
  let isSick = pet.isSick;

  stats = applyStatsEffect(stats, SNACK_EFFECT);
  snackCount++;

  // Overfeeding snacks can make pet sick
  if (snackCount > MAX_DAILY_SNACKS && Math.random() < 0.4) {
    isSick = true;
    addShortTermMemory(pet.id, '零食吃太多了，肚子不舒服...', 'sick');
  } else {
    addShortTermMemory(pet.id, '零食好好吃！', 'happy');
  }

  const overSnacked = snackCount > MAX_DAILY_SNACKS;
  isSick = isSick || shouldGetSick(stats, pet.isSick);

  await prisma.pet.update({
    where: { id: pet.id },
    data: {
      stats: JSON.stringify(stats),
      snackCount,
      snackDate: today,
      isSick,
      sickSince: isSick && !pet.isSick ? new Date() : pet.sickSince,
    },
  });

  return NextResponse.json({
    stats,
    mood: deriveMood(stats),
    isSick,
    snackCount,
    warning: overSnacked ? '零食吃太多了...' : null,
  });
}
