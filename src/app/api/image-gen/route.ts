import { NextRequest, NextResponse } from 'next/server';
import { createImageTask, queryImageTask } from '@/lib/image-gen';

/**
 * POST /api/image-gen — create a new image generation task
 * Body: { promptText, inputImageUrls?, aspectRatio?, bizId? }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { promptText, inputImageUrls, aspectRatio, bizId } = body;
    if (!promptText) {
      return NextResponse.json({ error: 'promptText is required' }, { status: 400 });
    }
    const taskId = await createImageTask({ promptText, inputImageUrls, aspectRatio, bizId });
    return NextResponse.json({ taskId });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * GET /api/image-gen?taskId=xxx — poll task status
 */
export async function GET(request: NextRequest) {
  const taskId = request.nextUrl.searchParams.get('taskId');
  if (!taskId) {
    return NextResponse.json({ error: 'taskId is required' }, { status: 400 });
  }
  try {
    const result = await queryImageTask(taskId);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
