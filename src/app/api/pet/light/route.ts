import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function POST(request: NextRequest) {
  const { userId, lightsOff } = await request.json();
  if (!userId) return NextResponse.json({ error: '缺少参数' }, { status: 400 });

  const pet = await prisma.pet.findFirst({ where: { ownerId: userId } });
  if (!pet) return NextResponse.json({ error: '未找到宠物' }, { status: 404 });

  await prisma.pet.update({
    where: { id: pet.id },
    data: { lightsOff: !!lightsOff },
  });

  return NextResponse.json({ lightsOff: !!lightsOff });
}
