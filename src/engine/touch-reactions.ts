import type { TouchReaction, TouchZone, TouchGesture, Mood } from '@/types/pet';

type ReactionPool = Record<string, TouchReaction[]>;

const BASE_REACTIONS: ReactionPool = {
  head_tap: [
    { animation: 'happy_squint', thought: '嘿嘿，好舒服~', statsEffect: { happiness: 2 } },
    { animation: 'purr', thought: '再摸摸嘛~', statsEffect: { happiness: 3, affection: 1 } },
    { animation: 'nuzzle', thought: '喜欢你！', statsEffect: { affection: 2 } },
    { animation: 'shy', thought: '人家会害羞的…', statsEffect: { happiness: 1 } },
  ],
  head_drag: [
    { animation: 'purr', thought: '好舒服，继续继续~', statsEffect: { happiness: 4, affection: 2 } },
    { animation: 'happy_squint', thought: '嗯~就是这里~', statsEffect: { happiness: 3 } },
  ],
  body_tap: [
    { animation: 'wiggle', thought: '痒痒的！', statsEffect: { happiness: 1 } },
    { animation: 'roll_over', thought: '帮我挠肚子~', statsEffect: { happiness: 2 } },
    { animation: 'stretch', thought: '伸个懒腰~', statsEffect: { energy: 1 } },
  ],
  body_drag: [
    { animation: 'purr', thought: '暖暖的~', statsEffect: { happiness: 3, affection: 1 } },
  ],
  feet_tap: [
    { animation: 'jump_surprise', thought: '哇！好痒！', statsEffect: { happiness: 1 } },
    { animation: 'annoyed', thought: '别碰脚脚！', statsEffect: { happiness: -1 } },
    { animation: 'wiggle', thought: '哈哈哈停下~', statsEffect: { happiness: 2 } },
  ],
  long_press: [
    { animation: 'sleep', thought: '好温暖…困了…', statsEffect: { happiness: 3, energy: 2 } },
    { animation: 'nuzzle', thought: '不要走！', statsEffect: { affection: 3 } },
  ],
  rapid_tap: [
    { animation: 'dizzy', thought: '头晕了！', statsEffect: { happiness: -1 } },
    { animation: 'annoyed', thought: '别闹啦！', statsEffect: { happiness: -2 } },
    { animation: 'happy_squint', thought: '来抓我呀！', statsEffect: { happiness: 2 } },
  ],
};

/**
 * 根据触摸区域、手势和宠物情绪获取一个随机反应
 */
export function getRandomReaction(
  zone: TouchZone,
  gesture: TouchGesture,
  mood: Mood
): TouchReaction {
  let key: string;

  if (gesture === 'long_press') {
    key = 'long_press';
  } else if (gesture === 'rapid_tap') {
    key = 'rapid_tap';
  } else {
    key = `${zone}_${gesture === 'drag' ? 'drag' : 'tap'}`;
  }

  const pool = BASE_REACTIONS[key] ?? BASE_REACTIONS[`${zone}_tap`] ?? BASE_REACTIONS.body_tap;

  // 根据情绪调整概率
  let filtered = pool;
  if (mood === 'sad') {
    filtered = pool.filter(r => (r.statsEffect.happiness ?? 0) >= 0);
    if (filtered.length === 0) filtered = pool;
  } else if (mood === 'sleepy') {
    const sleepReaction: TouchReaction = {
      animation: 'sleep',
      thought: 'zzZ...',
      statsEffect: { energy: 1 },
    };
    return sleepReaction;
  }

  return filtered[Math.floor(Math.random() * filtered.length)];
}
