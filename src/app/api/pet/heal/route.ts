import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { applyStatsEffect, deriveMood, HEAL_EFFECT } from '@/engine/state-machine';
import { addShortTermMemory } from '@/engine/memory-manager';
import type { PetStats } from '@/types/pet';

export async function POST(request: NextRequest) {
  const { userId } = await request.json();

  if (!userId) {
    return NextResponse.json({ error: '缺少参数' }, { status: 400 });
  }

  const pet = await prisma.pet.findFirst({ where: { ownerId: userId } });
  if (!pet) {
    return NextResponse.json({ error: '未找到宠物' }, { status: 404 });
  }

  if (!pet.isSick) {
    return NextResponse.json({ error: '宠物没有生病' }, { status: 400 });
  }

  let stats: PetStats = JSON.parse(pet.stats);
  stats = applyStatsEffect(stats, HEAL_EFFECT);

  await prisma.pet.update({
    where: { id: pet.id },
    data: {
      stats: JSON.stringify(stats),
      isSick: false,
      sickSince: null,
    },
  });

  addShortTermMemory(pet.id, '主人给我治疗了！感觉好多了！', 'happy');

  return NextResponse.json({
    stats,
    mood: deriveMood(stats),
    isSick: false,
  });
}
