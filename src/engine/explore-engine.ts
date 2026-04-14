import { llm } from '@/lib/llm/router';
import type { ExplorationReport, PetStats, PetPersonality } from '@/types/pet';

const EXPLORE_DESTINATIONS = [
  '神社の裏庭', '商店街の路地', '桜並木の公園', '海辺の岩場',
  '古い図書館', '温泉の近くの森', '夜市の屋台街', '竹林の小道',
  '川沿いの堤防', '駅前の花壇', '屋上の秘密花園', '地下鉄の隅っこ',
  '雨上がりの虹の見える丘', '星空の見える展望台', '古いお寺の鐘楼',
];

const EXPLORE_SYSTEM_PROMPT = `你是一只AI宠物的探索叙事引擎。宠物外出探索并回来报告它的见闻。

请生成一段简短而有趣的探索故事，以宠物的视角叙述。故事需要包含至少1-3个"发现物"。

发现物的稀有度规则：
- common(普通): 70% 概率 - 普通的小物品、花朵、石头等
- uncommon(少见): 20% 概率 - 有趣的小玩意、特殊的食物等
- rare(稀有): 8% 概率 - 罕见的宝物、神秘的道具等
- legendary(传说): 2% 概率 - 极其罕见的传说级物品

返回严格的 JSON 格式，不要添加任何其他内容：
{
  "story": "探索故事（2-4段，用\\n分隔）",
  "discoveries": [
    {
      "name": "物品名",
      "type": "item|friend|place|secret",
      "description": "物品描述",
      "rarity": "common|uncommon|rare|legendary",
      "icon": "一个合适的emoji"
    }
  ],
  "moodChange": "探索后的情绪变化描述",
  "statsEffect": {
    "happiness": 数字变化,
    "curiosity": 数字变化,
    "energy": 数字变化,
    "experience": 数字变化
  }
}`;

interface ExploreContext {
  petName: string;
  species: string;
  personality: PetPersonality;
  stats: PetStats;
  destination: string;
  duration: number;
}

export function pickRandomDestination(): string {
  return EXPLORE_DESTINATIONS[Math.floor(Math.random() * EXPLORE_DESTINATIONS.length)];
}

export async function generateExplorationReport(ctx: ExploreContext): Promise<ExplorationReport> {
  const userPrompt = `宠物名：${ctx.petName}
物种：${ctx.species}
性格：${ctx.personality.traits.join('、')}
说话风格：${ctx.personality.speechStyle}
目的地：${ctx.destination}
探索时长：${ctx.duration}分钟
当前体力：${ctx.stats.energy}/100
当前好奇心：${ctx.stats.curiosity}/100

请生成这次探索的故事和发现物。`;

  try {
    const response = await llm.chat([
      { role: 'system', content: EXPLORE_SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.9, maxTokens: 1024 });

    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      return {
        destination: ctx.destination,
        duration: ctx.duration,
        story: result.story,
        discoveries: result.discoveries ?? [],
        moodChange: result.moodChange ?? '心情不错',
        statsEffect: result.statsEffect ?? { happiness: 5, curiosity: -15, energy: -10, experience: 8 },
      };
    }
  } catch (error) {
    console.error('探索生成失败:', error);
  }

  return fallbackExploration(ctx);
}

function fallbackExploration(ctx: ExploreContext): ExplorationReport {
  const discoveries = [
    { name: '光滑的小石头', type: 'item' as const, description: '在河边捡到的一颗圆润光滑的小石头', rarity: 'common' as const, icon: '🪨' },
    { name: '四叶草', type: 'item' as const, description: '在草丛中发现的幸运四叶草', rarity: 'uncommon' as const, icon: '🍀' },
  ];

  return {
    destination: ctx.destination,
    duration: ctx.duration,
    story: `${ctx.petName}来到了${ctx.destination}，好奇地四处探索。\n在这里发现了一些有趣的东西，开心地带回来给主人看。`,
    discoveries: discoveries.slice(0, Math.random() > 0.5 ? 2 : 1),
    moodChange: '探索完心情很好',
    statsEffect: { happiness: 5, curiosity: -15, energy: -10, experience: 8 },
  };
}
