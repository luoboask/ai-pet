import { NextResponse } from 'next/server';
import { generateFallbackPet } from '@/engine/adoption';

export async function POST() {
  const candidate = generateFallbackPet();
  return NextResponse.json(candidate);
}
