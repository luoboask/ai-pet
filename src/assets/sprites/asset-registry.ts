/**
 * Asset Registry — abstraction layer between business logic and rendering.
 *
 * Responsibilities:
 *   1. Define all visual actions the system can request (open-ended, not a fixed union)
 *   2. Map business actions → visual animations with fallback chains
 *   3. Resolve the best available animation for the current asset pack
 *   4. Manage asset packs (swappable sprite sheets per species)
 */

import type { SpriteSheetConfig } from '@/lib/sprites';
import type { PetSpecies } from '@/types/pet';

// ---------------------------------------------------------------------------
// Fallback chains: if a visual action isn't in the current sprite sheet,
// walk the chain until one is found; ultimate fallback is always 'idle'.
// ---------------------------------------------------------------------------

const FALLBACK_CHAINS: Record<string, string[]> = {
  // Life actions
  clean:        ['sweep', 'happy', 'idle'],
  bath:         ['clean', 'happy', 'idle'],
  heal:         ['medicine', 'recover', 'happy', 'idle'],
  snack:        ['eat', 'idle'],
  play_active:  ['play_ball', 'happy', 'idle'],
  refuse:       ['angry', 'annoyed', 'idle'],
  exhausted:    ['faint', 'sad', 'idle'],

  // Environment reactions
  night_sleep:  ['sleep', 'idle'],
  wake_up:      ['stretch', 'idle'],
  rain:         ['scared', 'sad', 'idle'],
  cold:         ['nervous', 'sad', 'idle'],
  lights_off:   ['sleep', 'idle'],
  lights_on:    ['wake_up', 'stretch', 'idle'],

  // Status expressions
  thinking:     ['idle'],
  talking:      ['singing', 'happy', 'idle'],
  hungry:       ['beg', 'pleading', 'sad', 'idle'],
  poop:         ['annoyed', 'idle'],

  // Growth / events
  evolve:       ['celebrate', 'happy', 'idle'],
  depart:       ['goodbye', 'walk', 'idle'],
  discover:     ['shocked', 'happy_squint', 'happy', 'idle'],

  // Game states
  catch:        ['play_ball', 'eat', 'happy', 'idle'],
  dodge:        ['jump_surprise', 'scared', 'idle'],
  win:          ['celebrate', 'proud', 'happy', 'idle'],
  lose:         ['cry', 'sad', 'idle'],

  // Emotions fallbacks (for sheets that have limited frames)
  cry:          ['sad', 'idle'],
  angry:        ['annoyed', 'frustrated', 'idle'],
  love:         ['happy_squint', 'happy', 'idle'],
  confused:     ['thinking', 'idle'],
  embarrassed:  ['shy', 'idle'],
  scared:       ['nervous', 'sad', 'idle'],
  bored:        ['nostalgic', 'idle'],
  singing:      ['happy', 'idle'],
  proud:        ['determined', 'happy', 'idle'],
  nervous:      ['scared', 'shy', 'idle'],
  lonely:       ['sad', 'idle'],
  jealous:      ['angry', 'annoyed', 'idle'],
  grateful:     ['love', 'happy', 'idle'],
  mischievous:  ['smirking', 'happy', 'idle'],
  dreamy:       ['nostalgic', 'idle'],
  determined:   ['proud', 'happy', 'idle'],
  relieved:     ['happy', 'idle'],
  nostalgic:    ['dreamy', 'idle'],
  frustrated:   ['angry', 'annoyed', 'idle'],
  laughing:     ['happy', 'idle'],
  winking:      ['happy_squint', 'idle'],
  smirking:     ['mischievous', 'idle'],
  pleading:     ['beg', 'sad', 'idle'],
  shocked:      ['jump_surprise', 'idle'],

  // Interaction fallbacks
  pet_head:     ['nuzzle', 'happy', 'idle'],
  belly_rub:    ['purr', 'happy', 'idle'],
  nuzzle_hand:  ['nuzzle', 'happy', 'idle'],
  wave:         ['greet', 'happy', 'idle'],
  beg:          ['pleading', 'hungry', 'sad', 'idle'],
  give_gift:    ['proud', 'happy', 'idle'],
  receive_gift: ['shocked', 'happy', 'idle'],
  play_ball:    ['play_fetch', 'happy', 'idle'],
  play_fetch:   ['play_ball', 'happy', 'idle'],
  picked_up:    ['shocked', 'happy', 'idle'],
  cuddling:     ['purr', 'nuzzle', 'happy', 'idle'],
  lick_hand:    ['nuzzle', 'happy', 'idle'],
  paw_screen:   ['wave', 'idle'],
  high_five:    ['celebrate', 'happy', 'idle'],
  follow:       ['walk', 'idle'],
  hiding:       ['scared', 'shy', 'idle'],
  peeking:      ['shy', 'idle'],
  sniffing:     ['explore_out', 'walk', 'idle'],
  greet:        ['wave', 'happy', 'idle'],
  goodbye:      ['wave', 'sad', 'idle'],

  // Health & Activity fallbacks
  medicine:     ['eat', 'idle'],
  sneeze:       ['sick', 'idle'],
  bandaged:     ['sick', 'sad', 'idle'],
  recover:      ['stretch', 'happy', 'idle'],
  sweep:        ['clean', 'idle'],
  exercise:     ['dance', 'happy', 'idle'],
  yoga:         ['meditate', 'stretch', 'idle'],
  meditate:     ['yoga', 'idle'],
  faint:        ['sick', 'sleep', 'idle'],
  celebrate:    ['dance', 'happy', 'idle'],
  dance:        ['celebrate', 'happy', 'idle'],
  costume:      ['proud', 'idle'],
  garden:       ['idle'],
  cook:         ['eat', 'idle'],
  read:         ['thinking', 'idle'],
  paint:        ['thinking', 'idle'],
  stargaze:     ['dreamy', 'idle'],
  fishing:      ['idle'],
  build:        ['idle'],

  // Original fallbacks
  sick:         ['bandaged', 'sad', 'idle'],
  explore_out:  ['sniffing', 'walk', 'idle'],
  explore_back: ['walk', 'idle'],
  happy_squint: ['laughing', 'happy', 'idle'],
  purr:         ['cuddling', 'happy_squint', 'happy', 'idle'],
  nuzzle:       ['pet_head', 'happy', 'idle'],
  shy:          ['embarrassed', 'idle'],
  wiggle:       ['dance', 'idle'],
  roll_over:    ['belly_rub', 'sleep', 'idle'],
  stretch:      ['recover', 'idle'],
  jump_surprise:['shocked', 'happy', 'idle'],
  dizzy:        ['faint', 'annoyed', 'idle'],
  annoyed:      ['frustrated', 'angry', 'sad', 'idle'],
};

// ---------------------------------------------------------------------------
// Business action → visual action mapping.
// Business code calls `resolveAction('feedMeal')` and gets the right visual.
// ---------------------------------------------------------------------------

const ACTION_TO_VISUAL: Record<string, string> = {
  // Feeding
  feed:         'eat',
  feedMeal:     'eat',
  feedSnack:    'snack',
  feedRefuse:   'refuse',

  // Care
  play:         'play_active',
  clean:        'clean',
  heal:         'heal',
  lightsOff:    'lights_off',
  lightsOn:     'lights_on',
  bath:         'bath',

  // Mood-driven idle overrides
  mood_hungry:  'hungry',
  mood_sleepy:  'night_sleep',
  mood_curious: 'explore_out',
  mood_excited: 'happy',
  mood_sad:     'lonely',
  mood_sick:    'sick',
  mood_lonely:  'lonely',

  // Tick behaviors
  tick_sleep:   'sleep',
  tick_play:    'play_ball',
  tick_eat:     'eat',
  tick_explore: 'sniffing',
  tick_wander:  'follow',
  tick_emote:   'idle',
  tick_speak:   'talking',
  tick_idle:    'idle',

  // Chat
  chat_thinking:'thinking',
  chat_talking: 'talking',

  // Touch / interaction
  touch_head:   'pet_head',
  touch_body:   'belly_rub',
  touch_feet:   'paw_screen',
  touch_love:   'love',
  touch_nuzzle: 'nuzzle',

  // Games
  game_win:     'win',
  game_lose:    'lose',
  game_catch:   'catch',
  game_dodge:   'dodge',

  // Events
  evolve:       'evolve',
  depart:       'depart',
  discover:     'discover',
  sickOnset:    'sick',
  poopAlert:    'poop',
  greeting:     'greet',
  farewell:     'goodbye',

  // Activities
  reading:      'read',
  painting:     'paint',
  cooking:      'cook',
  exercising:   'exercise',
  dancing:      'dance',
  celebrating:  'celebrate',
  gardening:    'garden',
  stargazing:   'stargaze',
};

// ---------------------------------------------------------------------------
// Asset Pack management
// ---------------------------------------------------------------------------

export interface AssetPack {
  id: string;
  name: string;
  config: SpriteSheetConfig;
}

const packs = new Map<string, AssetPack>();
const speciesBindings = new Map<string, string>(); // species → pack id

export function registerAssetPack(pack: AssetPack): void {
  packs.set(pack.id, pack);
}

export function bindSpecies(species: PetSpecies, packId: string): void {
  speciesBindings.set(species, packId);
}

export function getAssetPack(species: PetSpecies): AssetPack | undefined {
  const packId = speciesBindings.get(species);
  return packId ? packs.get(packId) : undefined;
}

export function getSpriteConfigForSpecies(species: PetSpecies): SpriteSheetConfig | undefined {
  return getAssetPack(species)?.config;
}

// ---------------------------------------------------------------------------
// Resolution logic
// ---------------------------------------------------------------------------

/**
 * Given a visual action name and the current sprite config,
 * resolve to the best animation that actually exists in the config.
 */
export function resolveAnimation(
  visualAction: string,
  config: SpriteSheetConfig | undefined,
): string {
  if (!config) return visualAction;

  // Direct match
  if (config.animations[visualAction]) return visualAction;

  // Walk the fallback chain
  const chain = FALLBACK_CHAINS[visualAction];
  if (chain) {
    for (const fallback of chain) {
      if (config.animations[fallback]) return fallback;
    }
  }

  // Ultimate fallback
  return config.animations['idle'] ? 'idle' : Object.keys(config.animations)[0] ?? 'idle';
}

/**
 * Resolve a business action to the best available animation.
 * Business code calls: resolveAction('feedMeal', spriteConfig)
 */
export function resolveAction(
  businessAction: string,
  config: SpriteSheetConfig | undefined,
): string {
  const visual = ACTION_TO_VISUAL[businessAction] ?? businessAction;
  return resolveAnimation(visual, config);
}

/**
 * Check what animations are available vs missing in a given config.
 * Useful for asset QA and debugging.
 */
export function auditAssetCoverage(config: SpriteSheetConfig): {
  available: string[];
  missing: string[];
  fallbacks: Record<string, string>;
} {
  const allVisuals = new Set([
    ...Object.values(ACTION_TO_VISUAL),
    ...Object.keys(FALLBACK_CHAINS),
  ]);

  const available: string[] = [];
  const missing: string[] = [];
  const fallbacks: Record<string, string> = {};

  for (const visual of allVisuals) {
    if (config.animations[visual]) {
      available.push(visual);
    } else {
      missing.push(visual);
      fallbacks[visual] = resolveAnimation(visual, config);
    }
  }

  return { available, missing, fallbacks };
}
