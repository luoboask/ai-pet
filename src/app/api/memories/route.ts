import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(request: NextRequest) {
  const petId = request.nextUrl.searchParams.get('petId');
  if (!petId) {
    return NextResponse.json({ error: '缺少参数' }, { status: 400 });
  }

  const memories = await prisma.memory.findMany({
    where: { petId, type: 'LONG_TERM' },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: { content: true, emotion: true, createdAt: true },
  });

  return NextResponse.json({ memories });
}
