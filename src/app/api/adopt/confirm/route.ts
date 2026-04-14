import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { DEFAULT_STATS } from '@/engine/state-machine';

let spriteGenRunning = false;

async function triggerSpriteGen(petName: string, species: string, traits: string[], palette?: { primary: string; secondary: string; accent: string }) {
  if (spriteGenRunning) return;
  spriteGenRunning = true;
  try {
    const { generateSpriteSheet, processSpriteSheet } = await import('@/lib/sprites/server');
    const { registerSpriteSheet } = await import('@/assets/sprites/sprite-config');
    const result = await generateSpriteSheet({
      characterName: petName,
      characterType: species,
      traits,
      colors: palette,
      style: 'pixel',
    });
    const filename = `${species}-custom-${Date.now()}.png`;
    const processResult = await processSpriteSheet(result.imageBuffer, filename);
    registerSpriteSheet(species as import('@/types/pet').PetSpecies, processResult.config);
    console.log(`[SpriteGen] ✅ ${petName} sprite ready: ${processResult.config.src} (${processResult.frameCount} frames)`);
  } catch (err) {
    console.error('[SpriteGen] ❌ Background generation failed:', err);
  } finally {
    spriteGenRunning = false;
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { userId, name, species, speciesName, appearance, personality, adoptionScene, templateId } = body;

  if (!userId || !name) {
    return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
  }

  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, email: `${userId}@dev.local` },
  });

  const existing = await prisma.pet.findUnique({ where: { ownerId: userId } });
  if (existing) {
    return NextResponse.json({ error: '你已经有一只宠物了' }, { status: 400 });
  }

  const pet = await prisma.pet.create({
    data: {
      name,
      species: species ?? 'cat',
      speciesName: speciesName ?? null,
      stage: 'BABY',
      stats: JSON.stringify(DEFAULT_STATS),
      personality: JSON.stringify(personality),
      appearance: JSON.stringify({ ...appearance, templateId: templateId ?? undefined }),
      adoptionScene: JSON.stringify(adoptionScene),
      ownerId: userId,
    },
  });

  await prisma.memory.create({
    data: {
      type: 'LONG_TERM',
      content: adoptionScene.firstMemory,
      emotion: 'happy',
      importance: 10,
      petId: pet.id,
    },
  });

  // Fire-and-forget: generate custom sprite sheet in background
  triggerSpriteGen(
    name,
    species ?? 'cat',
    personality?.traits ?? [],
    appearance?.palette,
  );

  return NextResponse.json(pet);
}
