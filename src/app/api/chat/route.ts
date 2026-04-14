import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { llm } from '@/lib/llm/router';
import { deriveMood } from '@/engine/state-machine';
import { getMemoryContext, addShortTermMemory } from '@/engine/memory-manager';
import type { PetStats, PetPersonality } from '@/types/pet';

const VALID_ACTIONS = new Set([
  'idle', 'happy', 'nuzzle', 'sad', 'eat', 'sleep',
  'walk', 'shy', 'jump_surprise', 'wiggle',
]);

function buildSystemPrompt(
  pet: { name: string; species: string; speciesName: string | null },
  personality: PetPersonality,
  stats: PetStats,
  mood: string,
  memoryContext: string,
) {
  return `你是一只名为「${pet.name}」的AI宠物。

物种：${pet.speciesName || pet.species}
性格：${personality.traits.join('、')}
说话风格：${personality.speechStyle}
性格描述：${personality.description}

当前状态：
- 饥饿度：${stats.hunger}/100（越高越饿）
- 快乐值：${stats.happiness}/100
- 体力：${stats.energy}/100
- 健康：${stats.health}/100
- 亲密度：${stats.affection}/100
- 好奇心：${stats.curiosity}/100
- 当前情绪：${mood}

最近的记忆：
${memoryContext}

回复规则：
1. 完全以宠物身份说话，保持性格和说话风格
2. 回复简短可爱（1-3句话）
3. 根据当前状态自然表达
4. 可以用动作描写（*蹭蹭* *歪头*）
5. 适时提起和主人之间的记忆
6. 永远不要跳出宠物角色

回复格式（严格遵守，共两行）：
第一行只写动作标记，格式为 @ACTION:动作名
第二行起写你要说的话

动作名从以下选一个：
idle, happy, nuzzle, sad, eat, sleep, walk, shy, jump_surprise, wiggle

示例：
@ACTION:happy
*摇尾巴* 主人回来啦！今天好开心呀～`;
}

export async function POST(request: NextRequest) {
  const { userId, message } = await request.json();

  if (!userId || !message) {
    return Response.json({ error: '缺少参数' }, { status: 400 });
  }

  const pet = await prisma.pet.findFirst({ where: { ownerId: userId } });
  if (!pet) {
    return Response.json({ error: '未找到宠物' }, { status: 404 });
  }

  const stats: PetStats = JSON.parse(pet.stats);
  const personality: PetPersonality = JSON.parse(pet.personality);
  const mood = deriveMood(stats);
  const memories = await getMemoryContext(pet.id);

  const memoryContext = memories.length > 0
    ? memories.map(m => `- ${m.content}`).join('\n')
    : '暂无记忆';

  const systemPrompt = buildSystemPrompt(pet, personality, stats, mood, memoryContext);

  const recentChats = await prisma.chatMessage.findMany({
    where: { petId: pet.id },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  const chatHistory = recentChats
    .reverse()
    .map(c => ({ role: c.role as 'user' | 'assistant', content: c.content }));

  const messages = [
    { role: 'system' as const, content: systemPrompt },
    ...chatHistory,
    { role: 'user' as const, content: message },
  ];

  let stream: AsyncIterable<string> | null = null;
  try {
    stream = llm.streamChat(messages, { temperature: 0.85, maxTokens: 256 });
  } catch {
    stream = null;
  }

  if (!stream) {
    return handleNonStreaming(messages, pet, stats, mood, message);
  }

  const encoder = new TextEncoder();
  const petId = pet.id;
  const petMood = mood;

  const readable = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (data: string) => {
        if (closed) return;
        try { controller.enqueue(encoder.encode(data)); }
        catch { closed = true; }
      };
      const close = () => {
        if (closed) return;
        try { controller.close(); } catch { /* already closed */ }
        closed = true;
      };

      let buf = '';
      let inThink = false;
      let actionSent = false;
      let action = 'idle';
      let textStarted = false;
      let fullText = '';
      let lastKeepAlive = Date.now();

      // Keep connection alive during LLM processing
      send(`: connected\n\n`);
      const keepAliveTimer = setInterval(() => {
        send(`: keepalive\n\n`);
      }, 5000);

      try {
        for await (const chunk of stream) {
          if (closed) break;

          buf += chunk;

          // Strip <think>...</think> blocks (may span multiple chunks)
          // Send keepalive during think phase to prevent connection timeout
          while (true) {
            if (inThink) {
              const endIdx = buf.indexOf('</think>');
              if (endIdx === -1) {
                buf = '';
                const now = Date.now();
                if (now - lastKeepAlive > 3000) {
                  send(`: thinking\n\n`);
                  lastKeepAlive = now;
                }
                break;
              }
              buf = buf.slice(endIdx + 8);
              inThink = false;
              continue;
            }
            const startIdx = buf.indexOf('<think>');
            if (startIdx === -1) break;
            buf = buf.slice(0, startIdx);
            inThink = true;
          }

          if (!buf) continue;

          if (!actionSent) {
            const nlIdx = buf.indexOf('\n');
            if (nlIdx !== -1) {
              const firstLine = buf.slice(0, nlIdx).trim();
              const actionMatch = firstLine.match(/@ACTION:(\w+)/);
              if (actionMatch && VALID_ACTIONS.has(actionMatch[1])) {
                action = actionMatch[1];
              }
              actionSent = true;
              send(`data: ${JSON.stringify({ type: 'action', action })}\n\n`);
              buf = buf.slice(nlIdx + 1);
            } else if (buf.length > 60) {
              actionSent = true;
              send(`data: ${JSON.stringify({ type: 'action', action: 'idle' })}\n\n`);
            } else {
              continue;
            }
          }

          if (actionSent && buf.length > 0) {
            if (!textStarted) {
              buf = buf.replace(/^\n+/, '');
              if (!buf) continue;
              textStarted = true;
            }
            fullText += buf;
            send(`data: ${JSON.stringify({ type: 'text', content: buf })}\n\n`);
            buf = '';
          }
        }

        // Flush remaining buffer
        if (buf.trim() && !closed) {
          if (!actionSent) {
            const actionMatch = buf.match(/@ACTION:(\w+)/);
            action = (actionMatch && VALID_ACTIONS.has(actionMatch[1])) ? actionMatch[1] : 'idle';
            send(`data: ${JSON.stringify({ type: 'action', action })}\n\n`);
            buf = buf.replace(/@ACTION:\w+\n?/, '');
          }
          fullText += buf;
          send(`data: ${JSON.stringify({ type: 'text', content: buf })}\n\n`);
        }

        // Persist after streaming completes
        const replyText = fullText.trim() || '*歪歪头*';
        const newStats = { ...stats, affection: Math.min(100, stats.affection + 1), happiness: Math.min(100, stats.happiness + 2) };

        await Promise.all([
          prisma.chatMessage.createMany({
            data: [
              { role: 'user', content: message, petId },
              { role: 'assistant', content: replyText, petId },
            ],
          }),
          prisma.pet.update({ where: { id: petId }, data: { stats: JSON.stringify(newStats) } }),
        ]);

        addShortTermMemory(petId, `主人说：「${message}」，我回答：「${replyText.slice(0, 50)}...」`, petMood);

        send(`data: ${JSON.stringify({
          type: 'done',
          stats: newStats,
          mood: deriveMood(newStats),
        })}\n\n`);
      } catch (err) {
        if (!closed) console.error('聊天流式失败:', err);
        send(`data: ${JSON.stringify({ type: 'error' })}\n\n`);
      } finally {
        clearInterval(keepAliveTimer);
        close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}

async function handleNonStreaming(
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  pet: { id: string; stats: string; stage: string },
  stats: PetStats,
  mood: string,
  userMessage: string,
) {
  try {
    const response = await llm.chat(messages, { temperature: 0.85, maxTokens: 256 });
    const raw = response.content.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

    let reply = raw;
    let action = 'idle';

    const actionMatch = raw.match(/@ACTION:(\w+)/);
    if (actionMatch && VALID_ACTIONS.has(actionMatch[1])) {
      action = actionMatch[1];
      reply = raw.replace(/@ACTION:\w+\n?/, '').trim();
    }

    await prisma.chatMessage.createMany({
      data: [
        { role: 'user', content: userMessage, petId: pet.id },
        { role: 'assistant', content: reply, petId: pet.id },
      ],
    });

    addShortTermMemory(pet.id, `主人说：「${userMessage}」，我回答：「${reply.slice(0, 50)}...」`, mood);

    const newStats = { ...stats, affection: Math.min(100, stats.affection + 1), happiness: Math.min(100, stats.happiness + 2) };
    await prisma.pet.update({ where: { id: pet.id }, data: { stats: JSON.stringify(newStats) } });

    return Response.json({ reply, action, stats: newStats, mood: deriveMood(newStats) });
  } catch (error) {
    console.error('聊天失败:', error);
    return Response.json({ error: '聊天服务暂时不可用' }, { status: 500 });
  }
}
