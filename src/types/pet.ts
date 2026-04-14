// ============================================
// 宠物核心类型定义
// ============================================

// 宠物物种
export type PetSpecies = 'cat' | 'dog' | 'ai_original';

// 宠物成长阶段
export type PetStage = 'BABY' | 'CHILD' | 'TEEN' | 'ADULT';

// 宠物数值属性 (0-100)
export interface PetStats {
  hunger: number;        // 饥饿度 - 越高越饿
  happiness: number;     // 快乐值
  energy: number;        // 体力
  health: number;        // 健康度
  affection: number;     // 亲密度
  curiosity: number;     // 好奇心 - 驱动探索行为
  experience: number;    // 经验值 - 累积触发进化
  cleanliness: number;   // 清洁度 - 越低越脏
}

// 天气类型
export type WeatherType = 'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'windy';

// 情绪状态（由数值推导）
export type Mood =
  | 'happy'
  | 'content'
  | 'hungry'
  | 'tired'
  | 'sad'
  | 'sick'
  | 'excited'
  | 'sleepy'
  | 'curious';

// 宠物外观配置（用于渲染）
export interface PetAppearanceConfig {
  bodyShape: 'small_round' | 'medium' | 'tall_slim' | 'fluffy';
  ears: 'pointed' | 'round' | 'floppy' | 'long' | 'horns';
  tail: 'fluffy' | 'thin' | 'curly' | 'star' | 'flame';
  eyes: 'round' | 'narrow' | 'big_sparkle' | 'sleepy';
  extras: ('wings' | 'whiskers' | 'spots' | 'stripes' | 'glow')[];
  palette: {
    primary: string;
    secondary: string;
    accent: string;
  };
}

// 宠物性格
export interface PetPersonality {
  traits: string[];       // 性格特征，如 ["活泼", "好奇", "粘人"]
  description: string;    // AI 生成的性格描述
  speechStyle: string;    // 说话风格描述
}

// 领养场景
export interface AdoptionScene {
  scene: string;          // 偶遇场景，如 "下雨的小巷"
  backstory: string;      // 宠物背景故事
  firstMemory: string;    // 第一条记忆
}

// 宠物完整数据（前端使用）
export interface Pet {
  id: string;
  name: string;
  species: PetSpecies;
  speciesName?: string;
  stage: PetStage;
  stats: PetStats;
  personality: PetPersonality;
  appearance: PetAppearanceConfig;
  adoptionScene: AdoptionScene;
  mood: Mood;
  isSick: boolean;
  isDeparted: boolean;
  careQuality: 'excellent' | 'good' | 'poor';
  poopCount: number;
  lightsOff: boolean;
  careMissCount: number;
  activeCareCall?: { type: string; calledAt: number } | null;
  bornAt: Date;
  lastTickAt: Date;
}

// 照顾质量快照（用于多路线进化）
export interface CareSnapshot {
  timestamp: number;
  avgHappiness: number;
  avgHealth: number;
  avgAffection: number;
}

// 需要关注的状态
export type AttentionType = 'hungry' | 'sad' | 'sick' | 'low_energy' | 'lonely' | 'poop' | 'dirty' | null;

// ============================================
// AI 行为相关类型
// ============================================

// 宠物行为动作
export type PetActionType =
  | 'idle'
  | 'wander'
  | 'sleep'
  | 'play'
  | 'eat'
  | 'explore'
  | 'emote'
  | 'speak';

export interface PetAction {
  action: PetActionType;
  detail: string;
  mood_expression: string;
  thought?: string;
}

// ============================================
// 触摸互动类型
// ============================================

export type TouchZone = 'head' | 'body' | 'feet';

export type TouchGesture =
  | 'tap'
  | 'double_tap'
  | 'long_press'
  | 'rapid_tap'
  | 'drag';

export interface TouchReaction {
  animation: string;
  thought: string;
  statsEffect: Partial<PetStats>;
}

// ============================================
// 动画相关类型
// ============================================

/**
 * Known animation names. This is a `string` type extended with well-known
 * values so the asset registry can resolve arbitrary action names via
 * fallback chains without requiring type updates every time a new animation
 * is introduced.
 */
export type AnimationName = string & {};

export interface SpriteAnimation {
  name: string;
  frames: number[];
  frameRate: number;
  loop: boolean;
}

// ============================================
// 探索相关类型
// ============================================

export type ExploreStatus = 'IN_PROGRESS' | 'COMPLETED' | 'INTERRUPTED';

export type DiscoveryType = 'item' | 'friend' | 'place' | 'secret';
export type DiscoveryRarity = 'common' | 'uncommon' | 'rare' | 'legendary';

export interface Discovery {
  name: string;
  type: DiscoveryType;
  description: string;
  rarity: DiscoveryRarity;
  icon?: string;
}

export interface ExplorationReport {
  destination: string;
  duration: number;
  story: string;
  discoveries: Discovery[];
  moodChange: string;
  statsEffect: Partial<PetStats>;
}

// ============================================
// 记忆类型
// ============================================

export type MemoryType = 'SHORT_TERM' | 'LONG_TERM' | 'PERSONALITY';

export interface Memory {
  id: string;
  type: MemoryType;
  content: string;
  emotion?: string;
  importance: number;   // 1-10
  createdAt: Date;
}

// ============================================
// LLM 相关类型
// ============================================

export type LLMProviderId = 'openai' | 'anthropic' | 'ollama';

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMOptions {
  temperature?: number;
  maxTokens?: number;
  model?: string;
}

export interface LLMResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
  };
}
