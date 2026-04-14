import { llm } from '@/lib/llm/router';
import type { PetStats, PetSpecies, Mood, PetAction, PetPersonality, Memory } from '@/types/pet';
import { deriveMood } from './state-machine';

const BEHAVIOR_SYSTEM_PROMPT = `你是一只AI宠物的行为决策引擎。根据宠物的当前状态、记忆和环境，决定宠物下一步要做什么。

你必须严格返回以下JSON格式，不要添加任何其他内容：
{
  "action": "idle" | "wander" | "sleep" | "play" | "eat" | "explore" | "emote" | "speak",
  "detail": "具体行为描述（1-2句话）",
  "mood_expression": "表情关键词",
  "thought": "宠物的内心独白（可爱、简短）"
}

行为选择原则：
- 饥饿度>70: 倾向于 eat 或 speak（暗示想吃东西）
- 体力<30: 倾向于 sleep
- 好奇心>70且体力>40: 倾向于 explore
- 亲密度<25: 倾向于 speak 或 emote 来寻求关注
- 亲密度>80: 更容易撒娇或做出亲昵行为
- 快乐度>70: 倾向于 play 或 emote
- 快乐度<30: 倾向于 sad 的 emote
- 其他情况: idle 或 wander`;

interface BehaviorContext {
  stats: PetStats;
  mood: Mood;
  personality: PetPersonality;
  recentMemories: Memory[];
  timeOfDay: string;
  petName: string;
  species?: PetSpecies;
}

export async function decideBehavior(ctx: BehaviorContext): Promise<PetAction> {
  const hour = new Date().getHours();
  const timeDesc = hour < 6 ? '深夜' : hour < 9 ? '早晨' : hour < 12 ? '上午' : hour < 14 ? '中午' : hour < 18 ? '下午' : hour < 21 ? '傍晚' : '晚上';

  const memoryContext = ctx.recentMemories.length > 0
    ? `最近的记忆：\n${ctx.recentMemories.map(m => `- ${m.content}`).join('\n')}`
    : '暂无最近记忆';

  const speciesLabel = ctx.species === 'dog' ? '狗狗' : ctx.species === 'ai_original' ? 'AI精灵' : '猫咪';
  const userPrompt = `宠物名：${ctx.petName}（${speciesLabel}）
性格：${ctx.personality.traits.join('、')}
说话风格：${ctx.personality.speechStyle}
当前状态：饥饿${ctx.stats.hunger}/100, 快乐${ctx.stats.happiness}/100, 体力${ctx.stats.energy}/100, 健康${ctx.stats.health}/100, 好奇心${ctx.stats.curiosity}/100, 亲密度${ctx.stats.affection}/100
当前情绪：${ctx.mood}
当前时间：${timeDesc}
${memoryContext}

请决定宠物现在要做什么。`;

  try {
    const response = await llm.chat([
      { role: 'system', content: BEHAVIOR_SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.9, maxTokens: 256 });

    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as PetAction;
    }
  } catch (error) {
    console.error('行为决策 LLM 调用失败:', error);
  }

  return fallbackBehavior(ctx.stats, ctx.mood, ctx.species);
}

const SPECIES_IDLE_TABLE: Record<PetSpecies, PetAction[]> = {
  cat: [
    { action: 'idle', detail: '蜷在角落优雅地舔毛', mood_expression: 'content', thought: '保持仪态...' },
    { action: 'wander', detail: '轻手轻脚地在桌面上踱步', mood_expression: 'content', thought: '巡视一下领地' },
    { action: 'idle', detail: '看着窗外的影子发呆', mood_expression: 'curious', thought: '那是什么在动...' },
    { action: 'emote', detail: '伸了个大大的懒腰', mood_expression: 'content', thought: '啊~真舒服' },
  ],
  dog: [
    { action: 'idle', detail: '摇着尾巴等主人关注', mood_expression: 'happy', thought: '主人主人看我！' },
    { action: 'wander', detail: '兴奋地在屏幕里跑来跑去', mood_expression: 'happy', thought: '跑跑跑！' },
    { action: 'idle', detail: '趴下来用爪子捂住鼻子', mood_expression: 'content', thought: '嘿嘿...' },
    { action: 'emote', detail: '歪着头看向主人', mood_expression: 'curious', thought: '主人在做什么呀？' },
  ],
  ai_original: [
    { action: 'idle', detail: '闪烁着柔和的光芒思考', mood_expression: 'content', thought: '数据处理中...' },
    { action: 'wander', detail: '像素化地漂浮移动', mood_expression: 'curious', thought: '探测周围环境~' },
    { action: 'idle', detail: '发出轻柔的电子音', mood_expression: 'content', thought: 'beep boop~' },
    { action: 'emote', detail: '身体变换着微妙的颜色', mood_expression: 'happy', thought: '今天能量很充足！' },
  ],
};

function fallbackBehavior(stats: PetStats, mood: Mood, species: PetSpecies = 'cat'): PetAction {
  if (stats.hunger > 70) {
    const hungerLines: Record<PetSpecies, PetAction> = {
      cat: { action: 'emote', detail: '盯着食碗位置喵喵叫', mood_expression: 'hungry', thought: '饭呢？' },
      dog: { action: 'speak', detail: '汪汪叫着扒主人的脚', mood_expression: 'hungry', thought: '好饿好饿好饿！' },
      ai_original: { action: 'emote', detail: '能量指示灯变红闪烁', mood_expression: 'hungry', thought: '能量不足...' },
    };
    return hungerLines[species];
  }
  if (stats.affection < 25) {
    const lonelyLines: Record<PetSpecies, PetAction> = {
      cat: { action: 'emote', detail: '默默走到主人旁边蹭了蹭', mood_expression: 'sad', thought: '...想你了' },
      dog: { action: 'speak', detail: '呜呜地叫着凑过来', mood_expression: 'sad', thought: '主人不要我了吗...' },
      ai_original: { action: 'speak', detail: '发出微弱的求关注信号', mood_expression: 'sad', thought: '连接信号减弱...' },
    };
    return lonelyLines[species];
  }
  if (stats.energy < 25) {
    return { action: 'sleep', detail: '蜷成一团打盹', mood_expression: 'sleepy', thought: 'zzZ...' };
  }
  if (stats.curiosity > 70 && stats.energy > 40) {
    return { action: 'wander', detail: '到处嗅嗅看看', mood_expression: 'curious', thought: '那边有什么？' };
  }
  if (mood === 'happy' || mood === 'excited') {
    const happyLines: Record<PetSpecies, PetAction> = {
      cat: { action: 'play', detail: '追逐一个看不见的小虫子', mood_expression: 'happy', thought: '抓到了！' },
      dog: { action: 'play', detail: '追着自己的尾巴开心地转圈', mood_expression: 'happy', thought: '好开心！' },
      ai_original: { action: 'play', detail: '快速旋转发出彩色光芒', mood_expression: 'excited', thought: '超频运行中！' },
    };
    return happyLines[species];
  }
  if (mood === 'sad') {
    return { action: 'emote', detail: '趴在角落发呆', mood_expression: 'sad', thought: '有点无聊…' };
  }

  const table = SPECIES_IDLE_TABLE[species] ?? SPECIES_IDLE_TABLE.cat;
  return table[Math.floor(Math.random() * table.length)];
}
