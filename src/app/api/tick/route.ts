import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { executeTick } from '@/engine/tick-scheduler';

export async function POST(request: NextRequest) {
  const { userId } = await request.json();

  const pet = await prisma.pet.findFirst({ where: { ownerId: userId } });
  if (!pet) {
    return NextResponse.json({ error: '未找到宠物' }, { status: 404 });
  }

  const result = await executeTick(pet.id);
  if (!result) {
    return NextResponse.json({ error: '执行失败' }, { status: 500 });
  }

  return NextResponse.json(result);
}
