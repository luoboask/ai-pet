import { prisma } from '@/lib/db';
import { cache } from '@/lib/cache';
import { llm } from '@/lib/llm/router';
import type { Memory } from '@/types/pet';

const SHORT_TERM_KEY = (petId: string) => `stm:${petId}`;
const MAX_SHORT_TERM = 20;

/**
 * 添加短期记忆
 */
export function addShortTermMemory(petId: string, content: string, emotion?: string) {
  const memory: Memory = {
    id: `stm-${Date.now()}`,
    type: 'SHORT_TERM',
    content,
    emotion,
    importance: 3,
    createdAt: new Date(),
  };
  cache.pushToList(SHORT_TERM_KEY(petId), memory, MAX_SHORT_TERM);
}

/**
 * 获取短期记忆
 */
export function getShortTermMemories(petId: string): Memory[] {
  return cache.getList<Memory>(SHORT_TERM_KEY(petId));
}

/**
 * 获取最近的长期记忆
 */
export async function getLongTermMemories(petId: string, limit: number = 10): Promise<Memory[]> {
  const records = await prisma.memory.findMany({
    where: { petId, type: 'LONG_TERM' },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return records.map(r => ({
    id: r.id,
    type: r.type as Memory['type'],
    content: r.content,
    emotion: r.emotion ?? undefined,
    importance: r.importance,
    createdAt: r.createdAt,
  }));
}

/**
 * 保存长期记忆
 */
export async function saveLongTermMemory(
  petId: string,
  content: string,
  emotion?: string,
  importance: number = 5
) {
  await prisma.memory.create({
    data: { type: 'LONG_TERM', content, emotion, importance, petId },
  });
}

/**
 * 记忆整合：将短期记忆压缩为长期记忆
 */
export async function consolidateMemories(petId: string) {
  const shortTermMemories = getShortTermMemories(petId);
  if (shortTermMemories.length < 10) return;

  const memoryTexts = shortTermMemories.map(m => `[${m.emotion ?? ''}] ${m.content}`).join('\n');

  try {
    const response = await llm.chat([
      {
        role: 'system',
        content: `你是记忆整合器。将宠物最近的琐碎记忆压缩成1-3条重要的长期记忆摘要。
返回JSON数组格式：[{"content":"记忆摘要","emotion":"情感","importance":1到10的数字}]`,
      },
      {
        role: 'user',
        content: `请整合以下记忆：\n${memoryTexts}`,
      },
    ], { temperature: 0.3, maxTokens: 512 });

    const jsonMatch = response.content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const summaries = JSON.parse(jsonMatch[0]) as Array<{
        content: string;
        emotion: string;
        importance: number;
      }>;

      for (const s of summaries) {
        await saveLongTermMemory(petId, s.content, s.emotion, s.importance);
      }

      // 清空已整合的短期记忆
      cache.delete(SHORT_TERM_KEY(petId));
    }
  } catch (error) {
    console.error('记忆整合失败:', error);
  }
}

/**
 * 获取用于 LLM 上下文的记忆摘要
 */
export async function getMemoryContext(petId: string): Promise<Memory[]> {
  const shortTerm = getShortTermMemories(petId).slice(-5);
  const longTerm = await getLongTermMemories(petId, 5);
  return [...longTerm, ...shortTerm];
}
