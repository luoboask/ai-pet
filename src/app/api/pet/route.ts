import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { deriveMood, applyTimeDrift, shouldGetSick, getAttentionType, calculatePoopGeneration } from '@/engine/state-machine';
import type { PetStats, PetSpecies } from '@/types/pet';

export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get('userId');
  if (!userId) {
    return NextResponse.json({ error: '缺少 userId' }, { status: 400 });
  }

  const pet = await prisma.pet.findUnique({ where: { ownerId: userId } });
  if (!pet) {
    return NextResponse.json({ pet: null });
  }

  if (pet.isDeparted) {
    return NextResponse.json({ pet: null, departed: true, petName: pet.name });
  }

  const now = new Date();
  const lastTick = new Date(pet.lastTickAt);
  const elapsedMinutes = (now.getTime() - lastTick.getTime()) / 60000;

  let stats: PetStats = JSON.parse(pet.stats);
  let isSick = pet.isSick;
  let poopCount = pet.poopCount ?? 0;

  if (elapsedMinutes > 1) {
    const oldHunger = stats.hunger;
    stats = applyTimeDrift(stats, Math.min(elapsedMinutes, 480), isSick, poopCount, pet.lightsOff, (pet.species ?? 'cat') as PetSpecies);
    poopCount += calculatePoopGeneration(Math.min(elapsedMinutes, 480), Math.max(0, oldHunger - stats.hunger));
    const wasSick = isSick;
    isSick = shouldGetSick(stats, isSick);
    await prisma.pet.update({
      where: { id: pet.id },
      data: {
        stats: JSON.stringify(stats),
        lastTickAt: now,
        isSick,
        poopCount,
        sickSince: isSick && !wasSick ? now : (isSick ? pet.sickSince : null),
      },
    });
  }

  const mood = deriveMood(stats);

  let activeCareCall = null;
  try { activeCareCall = pet.activeCareCall ? JSON.parse(pet.activeCareCall) : null; } catch { /* empty */ }

  return NextResponse.json({
    pet: {
      ...pet,
      stats,
      personality: JSON.parse(pet.personality),
      appearance: JSON.parse(pet.appearance),
      adoptionScene: JSON.parse(pet.adoptionScene),
      mood,
      isSick,
      poopCount,
      lightsOff: pet.lightsOff,
      careMissCount: pet.careMissCount ?? 0,
      activeCareCall,
      attention: getAttentionType(stats, isSick, poopCount),
    },
  });
}

export async function DELETE(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get('userId');
  if (!userId) {
    return NextResponse.json({ error: '缺少 userId' }, { status: 400 });
  }

  const pet = await prisma.pet.findUnique({ where: { ownerId: userId } });
  if (!pet) {
    return NextResponse.json({ error: '没有宠物可以删除' }, { status: 404 });
  }

  await prisma.pet.delete({ where: { id: pet.id } });
  return NextResponse.json({ ok: true });
}
