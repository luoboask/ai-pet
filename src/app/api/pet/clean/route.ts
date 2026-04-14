import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { applyStatsEffect, deriveMood, CLEAN_EFFECT } from '@/engine/state-machine';
import { addShortTermMemory } from '@/engine/memory-manager';
import type { PetStats } from '@/types/pet';

export async function POST(request: NextRequest) {
  const { userId } = await request.json();
  if (!userId) return NextResponse.json({ error: '缺少参数' }, { status: 400 });

  const pet = await prisma.pet.findFirst({ where: { ownerId: userId } });
  if (!pet) return NextResponse.json({ error: '未找到宠物' }, { status: 404 });
  if ((pet.poopCount ?? 0) === 0) return NextResponse.json({ error: '没有需要清理的' }, { status: 400 });

  let stats: PetStats = JSON.parse(pet.stats);
  stats = applyStatsEffect(stats, CLEAN_EFFECT);

  await prisma.pet.update({
    where: { id: pet.id },
    data: { poopCount: 0, stats: JSON.stringify(stats) },
  });

  addShortTermMemory(pet.id, '主人帮我打扫干净了，好清爽！', 'happy');

  return NextResponse.json({ stats, mood: deriveMood(stats), poopCount: 0 });
}
