import { NextRequest, NextResponse } from 'next/server';
import { getAdoptPortrait } from '@/assets/sprites/adopt-sprites';

export async function GET(request: NextRequest) {
  const templateId = request.nextUrl.searchParams.get('id');
  if (!templateId) {
    return NextResponse.json({ src: null });
  }

  const src = getAdoptPortrait(templateId);
  return NextResponse.json({ src });
}
