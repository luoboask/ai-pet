/**
 * AI sprite sheet generation client.
 *
 * Calls the image generation API to create sprite sheets,
 * then downloads and returns the raw image buffer for processing.
 */

const API_BASE = 'https://pre-jptao-ai.alibaba-inc.com';

type TaskStatus = 'PENDING' | 'SUCCESS' | 'PROCESSING' | 'FINISHED' | 'FAIL';

interface CreateTaskResponse {
  success: boolean;
  errorMsg: string | null;
  data: {
    taskId: string;
    status: TaskStatus;
    message: string;
  } | null;
}

interface TaskResult {
  success: boolean;
  errorMsg: string | null;
  data: {
    taskId: number;
    status: TaskStatus;
    genImagePrompts: string[];
    imageUrls: string[];
    failReason: string | null;
    createTime: string;
    updateTime: string;
  } | null;
}

export interface SpriteGenRequest {
  characterName: string;
  characterType: string;
  traits: string[];
  colors?: {
    primary: string;
    secondary: string;
    accent: string;
  };
  style?: 'pixel' | 'chibi' | 'cartoon';
}

export interface SpriteGenResult {
  imageUrl: string;
  imageBuffer: Buffer;
  prompt: string;
}

export function buildSpritePrompt(req: SpriteGenRequest): string {
  const style = req.style ?? 'pixel';
  const colorHint = req.colors
    ? `Main color: ${req.colors.primary}, accent: ${req.colors.accent}.`
    : '';

  const styleMap = {
    pixel: 'pixel art style, 16-bit retro game aesthetic, crisp pixels, no anti-aliasing',
    chibi: 'chibi anime style, cute proportions, big head small body',
    cartoon: 'cartoon style, bold outlines, bright colors, smooth shading',
  };

  const traitStr = req.traits.length > 0 ? req.traits.join(', ') : 'cute, friendly';

  return [
    `Create a sprite sheet of a cute ${req.characterType} character named "${req.characterName}".`,
    `Style: ${styleMap[style]}.`,
    `Character personality: ${traitStr}.`,
    colorHint,
    '',
    'The sprite sheet should be arranged in a 5x5 grid with these poses:',
    'Row 1: Standing idle (2 frames with subtle breathing), walking (2 frames), eating with food',
    'Row 2: Standing front view, happy waving, running, eating big bite, eating chewing',
    'Row 3: Standing side view, excited jumping, running fast, eating from bowl, sleeping curled up',
    'Row 4: Holding item, eating from plate, sleeping with Zzz (2 frames), sleeping lying down',
    'Row 5: Standing neutral, sleepy with Zzz, happy bouncing, empty, running fast',
    '',
    'Requirements:',
    '- White or transparent background',
    '- Each character should be roughly the same size across all frames',
    '- Characters should be centered in their grid cell',
    '- Consistent art style across all frames',
    '- Square aspect ratio (1:1)',
  ].filter(Boolean).join('\n');
}

async function createTask(prompt: string): Promise<string> {
  const res = await fetch(`${API_BASE}/internal/gen/image/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      promptText: prompt,
      aspectRatio: '1:1',
      bizId: `sprite-${Date.now()}`,
    }),
  });

  const body: CreateTaskResponse = await res.json();

  if (!body.success || !body.data) {
    throw new Error(`Failed to create sprite task: ${body.errorMsg ?? 'unknown error'}`);
  }

  return body.data.taskId;
}

async function pollTask(taskId: string, maxWaitMs = 300_000): Promise<TaskResult['data']> {
  const start = Date.now();
  const POLL_INTERVAL = 15_000;

  while (Date.now() - start < maxWaitMs) {
    const res = await fetch(`${API_BASE}/internal/gen/image/task/${taskId}`);
    const body: TaskResult = await res.json();

    if (!body.success || !body.data) {
      throw new Error(`Task query failed: ${body.errorMsg ?? 'unknown error'}`);
    }

    const { status } = body.data;

    if (status === 'FINISHED') {
      return body.data;
    }

    if (status === 'FAIL') {
      throw new Error(`Sprite generation failed: ${body.data.failReason ?? 'unknown reason'}`);
    }

    await new Promise(r => setTimeout(r, POLL_INTERVAL));
  }

  throw new Error(`Sprite generation timed out after ${maxWaitMs / 1000}s`);
}

async function downloadImage(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download image: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function generateSpriteSheet(req: SpriteGenRequest): Promise<SpriteGenResult> {
  const prompt = buildSpritePrompt(req);
  const taskId = await createTask(prompt);

  const result = await pollTask(taskId);

  if (!result?.imageUrls?.length) {
    throw new Error('No images generated');
  }

  const imageUrl = result.imageUrls[0];
  const imageBuffer = await downloadImage(imageUrl);

  return { imageUrl, imageBuffer, prompt };
}
