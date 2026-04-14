import { NextRequest, NextResponse } from 'next/server';
import { processSpriteSheet } from '@/lib/sprites/server';
import { registerSpriteSheet } from '@/assets/sprites/sprite-config';
import type { PetSpecies } from '@/types/pet';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const species = (formData.get('species') as string) || 'cat';
    const gridCols = parseInt((formData.get('gridCols') as string) || '5', 10);
    const gridRows = parseInt((formData.get('gridRows') as string) || '5', 10);

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file provided' }, { status: 400 });
    }

    const arrayBuf = await file.arrayBuffer();
    const imageBuffer = Buffer.from(arrayBuf);
    const filename = `${species}-${Date.now()}.png`;

    const result = await processSpriteSheet(imageBuffer, filename, { gridCols, gridRows });

    registerSpriteSheet(species as PetSpecies, result.config);

    return NextResponse.json({
      success: true,
      data: {
        spriteSheet: result.config.src,
        frameCount: result.frameCount,
        frameSize: result.frameSize,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('Sprite upload processing failed:', message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
