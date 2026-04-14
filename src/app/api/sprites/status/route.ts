import { NextRequest, NextResponse } from 'next/server';
import { getSpriteConfig } from '@/assets/sprites/sprite-config';
import type { PetSpecies } from '@/types/pet';
import * as fs from 'fs';
import * as path from 'path';

export async function GET(request: NextRequest) {
  const species = request.nextUrl.searchParams.get('species') as PetSpecies | null;
  if (!species) {
    return NextResponse.json({ ready: false });
  }

  const config = getSpriteConfig(species);
  if (!config) {
    return NextResponse.json({ ready: false });
  }

  const filePath = path.join(process.cwd(), 'public', config.src);
  const exists = fs.existsSync(filePath);
  const isCustom = config.src.includes('-custom-');

  return NextResponse.json({
    ready: exists,
    custom: isCustom,
    src: exists ? config.src : null,
  });
}
