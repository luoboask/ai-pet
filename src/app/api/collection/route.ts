import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get('userId');
  if (!userId) {
    return NextResponse.json({ error: '缺少 userId' }, { status: 400 });
  }

  const pet = await prisma.pet.findFirst({ where: { ownerId: userId } });
  if (!pet) {
    return NextResponse.json({ error: '未找到宠物' }, { status: 404 });
  }

  const discoveries = await prisma.discoveryItem.findMany({
    where: { petId: pet.id },
    orderBy: { createdAt: 'desc' },
    include: { exploration: { select: { destination: true, departedAt: true } } },
  });

  const stats = {
    total: discoveries.length,
    common: discoveries.filter(d => d.rarity === 'common').length,
    uncommon: discoveries.filter(d => d.rarity === 'uncommon').length,
    rare: discoveries.filter(d => d.rarity === 'rare').length,
    legendary: discoveries.filter(d => d.rarity === 'legendary').length,
  };

  return NextResponse.json({ discoveries, stats });
}
