import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { applyStatsEffect, deriveMood } from '@/engine/state-machine';
import { generateExplorationReport } from '@/engine/explore-engine';
import { addShortTermMemory, saveLongTermMemory } from '@/engine/memory-manager';
import type { PetStats, PetPersonality } from '@/types/pet';

export async function POST(request: NextRequest) {
  const { userId, explorationId } = await request.json();

  const pet = await prisma.pet.findFirst({ where: { ownerId: userId } });
  if (!pet) {
    return NextResponse.json({ error: '未找到宠物' }, { status: 404 });
  }

  const exploration = await prisma.exploration.findUnique({
    where: { id: explorationId },
  });

  if (!exploration || exploration.petId !== pet.id) {
    return NextResponse.json({ error: '未找到探索记录' }, { status: 404 });
  }

  if (exploration.status === 'COMPLETED') {
    return NextResponse.json({ error: '探索已完成' }, { status: 400 });
  }

  const stats: PetStats = JSON.parse(pet.stats);
  const personality: PetPersonality = JSON.parse(pet.personality);

  const report = await generateExplorationReport({
    petName: pet.name,
    species: pet.speciesName || pet.species,
    personality,
    stats,
    destination: exploration.destination,
    duration: exploration.duration,
  });

  const newStats = applyStatsEffect(stats, report.statsEffect);

  // 更新探索记录
  await prisma.exploration.update({
    where: { id: explorationId },
    data: {
      status: 'COMPLETED',
      returnedAt: new Date(),
      story: report.story,
      statsEffect: JSON.stringify(report.statsEffect),
    },
  });

  // 保存发现物
  for (const disc of report.discoveries) {
    await prisma.discoveryItem.create({
      data: {
        name: disc.name,
        type: disc.type,
        description: disc.description,
        rarity: disc.rarity,
        icon: disc.icon,
        explorationId,
        petId: pet.id,
      },
    });
  }

  // 更新宠物状态
  await prisma.pet.update({
    where: { id: pet.id },
    data: { stats: JSON.stringify(newStats) },
  });

  // 记忆
  addShortTermMemory(pet.id, `探索了${exploration.destination}，${report.moodChange}`, 'happy');
  if (report.discoveries.some(d => d.rarity === 'rare' || d.rarity === 'legendary')) {
    await saveLongTermMemory(
      pet.id,
      `在${exploration.destination}探索时发现了珍贵物品：${report.discoveries.filter(d => d.rarity !== 'common').map(d => d.name).join('、')}`,
      'excited',
      8
    );
  }

  return NextResponse.json({
    report,
    stats: newStats,
    mood: deriveMood(newStats),
  });
}
