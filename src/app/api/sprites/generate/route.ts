import { NextRequest, NextResponse } from 'next/server';
import { generateSpriteSheet, processSpriteSheet } from '@/lib/sprites/server';
import { registerSpriteSheet } from '@/assets/sprites/sprite-config';
import type { PetSpecies } from '@/types/pet';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      petName = 'Pet',
      species = 'cat',
      personality = ['cute'],
      appearance,
      style = 'pixel',
    } = body;

    const filename = `${species}-${Date.now()}.png`;

    const genResult = await generateSpriteSheet({
      characterName: petName,
      characterType: species,
      traits: personality,
      colors: appearance,
      style,
    });

    // Step 2: Process the raw image (normalize, remove bg, align)
    const processResult = await processSpriteSheet(
      genResult.imageBuffer,
      filename,
    );

    // Step 3: Register the sprite config in memory
    registerSpriteSheet(species as PetSpecies, processResult.config);

    return NextResponse.json({
      success: true,
      data: {
        spriteSheet: processResult.config.src,
        frameCount: processResult.frameCount,
        frameSize: processResult.frameSize,
        prompt: genResult.prompt,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('Sprite generation failed:', message);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
