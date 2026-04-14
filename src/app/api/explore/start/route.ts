import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { deriveMood } from '@/engine/state-machine';
import { pickRandomDestination } from '@/engine/explore-engine';
import type { PetStats } from '@/types/pet';

export async function POST(request: NextRequest) {
  const { userId } = await request.json();

  const pet = await prisma.pet.findFirst({ where: { ownerId: userId } });
  if (!pet) {
    return NextResponse.json({ error: '未找到宠物' }, { status: 404 });
  }

  const stats: PetStats = JSON.parse(pet.stats);
  if (stats.energy < 20) {
    return NextResponse.json({ error: '宠物太累了，让它休息一下吧' }, { status: 400 });
  }

  const activeExploration = await prisma.exploration.findFirst({
    where: { petId: pet.id, status: 'IN_PROGRESS' },
  });
  if (activeExploration) {
    return NextResponse.json({ error: '宠物正在探索中', exploration: activeExploration }, { status: 400 });
  }

  const destination = pickRandomDestination();
  const duration = Math.floor(Math.random() * 10) + 5; // 5-15 分钟

  const exploration = await prisma.exploration.create({
    data: {
      destination,
      duration,
      petId: pet.id,
    },
  });

  return NextResponse.json({ exploration, message: `${pet.name} 出发前往 ${destination} 了！` });
}
