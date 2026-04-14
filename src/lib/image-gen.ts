/**
 * AI Image Generation client — wraps the internal social-media image generation API.
 * Async two-step flow: create task → poll until FINISHED or FAIL.
 */

const BASE_URL = process.env.IMAGE_GEN_BASE_URL ?? 'https://pre-jptao-ai.alibaba-inc.com';
const GENERATE_PATH = '/internal/gen/image/generate';
const TASK_PATH = '/internal/gen/image/task';

export type ImageTaskStatus = 'PENDING' | 'SUCCESS' | 'PROCESSING' | 'FINISHED' | 'FAIL';
export type AspectRatio = '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '4:5' | '5:4' | '9:16' | '16:9' | '21:9';

export interface CreateImageTaskParams {
  promptText: string;
  inputImageUrls?: string[];
  bizId?: string;
  aspectRatio?: AspectRatio;
}

export interface ImageTaskResult {
  taskId: string;
  status: ImageTaskStatus;
  genImagePrompts?: string[];
  imageUrls?: string[];
  failReason?: string;
  createTime?: string;
  updateTime?: string;
}

interface ApiResponse<T> {
  success: boolean;
  errorMsg?: string | null;
  data: T | null;
}

export async function createImageTask(params: CreateImageTaskParams): Promise<string> {
  const res = await fetch(`${BASE_URL}${GENERATE_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const body: ApiResponse<{ taskId: string; status: string; message: string }> = await res.json();
  if (!body.success || !body.data?.taskId) {
    throw new Error(body.errorMsg ?? 'Failed to create image task');
  }
  return body.data.taskId;
}

export async function queryImageTask(taskId: string): Promise<ImageTaskResult> {
  const res = await fetch(`${BASE_URL}${TASK_PATH}/${taskId}`);
  const body: ApiResponse<ImageTaskResult> = await res.json();
  if (!body.success || !body.data) {
    throw new Error(body.errorMsg ?? 'Failed to query image task');
  }
  return body.data;
}

/**
 * Create a task and poll until terminal state.
 * Returns the final result with imageUrls on success.
 */
export async function generateImage(
  params: CreateImageTaskParams,
  opts?: { pollIntervalMs?: number; timeoutMs?: number },
): Promise<ImageTaskResult> {
  const pollInterval = opts?.pollIntervalMs ?? 15000;
  const timeout = opts?.timeoutMs ?? 300000; // 5 min default
  const taskId = await createImageTask(params);
  const deadline = Date.now() + timeout;

  while (Date.now() < deadline) {
    const result = await queryImageTask(taskId);
    if (result.status === 'FINISHED') return result;
    if (result.status === 'FAIL') throw new Error(result.failReason ?? 'Image generation failed');
    await new Promise(r => setTimeout(r, pollInterval));
  }

  throw new Error('Image generation timed out');
}
