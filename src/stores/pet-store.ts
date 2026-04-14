import { create } from 'zustand';
import type { Pet, PetStats, TouchZone, TouchGesture, TouchReaction, AnimationName, AttentionType } from '@/types/pet';
import { deriveMood, applyStatsEffect, SNACK_EFFECT, CLEAN_EFFECT, BATH_EFFECT, getSpeciesPlayEffect, getSpeciesMealEffect } from '@/engine/state-machine';
import { getRandomReaction } from '@/engine/touch-reactions';
import { SFX } from '@/lib/audio';
import { resolveAction, resolveAnimation, getSpriteConfig } from '@/assets/sprites/sprite-config';

interface PetState {
  pet: Pet | null;
  isLoading: boolean;
  currentAnimation: AnimationName;
  thoughtBubble: string | null;
  floatingPosition: { x: number; y: number };
  evolutionMessage: string | null;
  departureMessage: string | null;
  attention: AttentionType;

  setPet: (pet: Pet) => void;
  clearPet: () => void;
  updateStats: (effect: Partial<PetStats>) => void;
  syncAction: (action: string, statsEffect?: Partial<PetStats>) => Promise<void>;
  feedMeal: () => void;
  feedSnack: () => void;
  play: () => void;
  heal: () => void;
  clean: () => void;
  bathe: () => void;
  toggleLight: () => void;
  resolveCareCall: () => void;
  touch: (zone: TouchZone, gesture: TouchGesture) => TouchReaction;
  setAnimation: (anim: AnimationName) => void;
  /** Play the best available animation for a business action */
  playAction: (action: string) => void;
  showThought: (text: string, durationMs?: number) => void;
  setFloatingPosition: (pos: { x: number; y: number }) => void;
  setLoading: (loading: boolean) => void;
}

function resolveForCurrentPet(action: string, pet: Pet | null): string {
  const species = pet?.species ?? 'cat';
  const config = getSpriteConfig(species);
  return resolveAction(action, config);
}

function resolveAnimForCurrentPet(anim: string, pet: Pet | null): string {
  const species = pet?.species ?? 'cat';
  const config = getSpriteConfig(species);
  return resolveAnimation(anim, config);
}

export const usePetStore = create<PetState>((set, get) => ({
  pet: null,
  isLoading: false,
  currentAnimation: 'idle',
  thoughtBubble: null,
  floatingPosition: { x: 0, y: 0 },
  evolutionMessage: null,
  departureMessage: null,
  attention: null,

  setPet: (pet) => set({ pet }),
  clearPet: () => set({ pet: null }),
  setLoading: (loading) => set({ isLoading: loading }),

  updateStats: (effect) => {
    const { pet } = get();
    if (!pet) return;
    const newStats = applyStatsEffect(pet.stats, effect);
    const newMood = deriveMood(newStats);
    set({ pet: { ...pet, stats: newStats, mood: newMood } });
  },

  syncAction: async (action, statsEffect) => {
    try {
      const res = await fetch('/api/pet/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 'dev-user-001', action, statsEffect }),
      });
      const data = await res.json();
      if (data.stats) {
        const { pet } = get();
        if (pet) {
          set({
            pet: { ...pet, stats: data.stats, mood: data.mood, stage: data.stage },
            evolutionMessage: data.evolved ? data.evolutionMessage : null,
          });
        }
      }
    } catch { /* silent - optimistic update already applied */ }
  },

  feedMeal: () => {
    const { pet } = get();
    if (!pet) return;
    if (pet.stats.hunger < 15) {
      get().playAction('feedRefuse');
      get().showThought('吃不下了...已经很饱了');
      SFX.sad();
      return;
    }
    get().updateStats(getSpeciesMealEffect(pet.species));
    get().playAction('feedMeal');
    get().showThought('好饱好饱！');
    get().syncAction('feed');
    SFX.feed();
  },

  feedSnack: () => {
    const { pet } = get();
    if (!pet) return;
    get().updateStats(SNACK_EFFECT);
    get().playAction('feedSnack');
    get().showThought('零食好好吃！');
    SFX.feed();
    fetch('/api/pet/snack', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'dev-user-001' }),
    }).then(r => r.json()).then(data => {
      if (data.stats) {
        const current = get().pet;
        if (current) set({ pet: { ...current, stats: data.stats, mood: data.mood, isSick: data.isSick ?? current.isSick } });
      }
      if (data.warning) {
        get().showThought(data.warning, 4000);
        get().playAction('sickOnset');
        SFX.sick();
      }
    }).catch(() => {});
  },

  play: () => {
    const { pet } = get();
    if (!pet) return;
    if (pet.stats.energy < 10) {
      get().setAnimation(resolveAnimForCurrentPet('sad', pet));
      get().showThought('太累了...想休息...');
      SFX.sad();
      return;
    }
    get().updateStats(getSpeciesPlayEffect(pet.species));
    get().playAction('play');
    get().showThought('好开心！');
    get().syncAction('play');
    SFX.play();
  },

  clean: async () => {
    const { pet } = get();
    if (!pet || !pet.poopCount) return;
    get().updateStats(CLEAN_EFFECT);
    get().playAction('clean');
    get().showThought('干干净净！');
    SFX.happy();
    try {
      const res = await fetch('/api/pet/clean', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 'dev-user-001' }),
      });
      const data = await res.json();
      if (data.stats) {
        const current = get().pet;
        if (current) set({ pet: { ...current, stats: data.stats, mood: data.mood, poopCount: 0 } });
      }
    } catch { /* silent */ }
  },

  bathe: () => {
    const { pet } = get();
    if (!pet) return;
    if (pet.stats.cleanliness > 85) {
      get().playAction('happy');
      get().showThought('已经很干净啦~');
      SFX.happy();
      return;
    }
    get().updateStats(BATH_EFFECT);
    get().playAction('bath');
    get().showThought('洗得好舒服！');
    get().syncAction('bath');
    SFX.happy();
  },

  toggleLight: async () => {
    const { pet } = get();
    if (!pet) return;
    const newState = !pet.lightsOff;
    set({ pet: { ...pet, lightsOff: newState } });
    get().playAction(newState ? 'lightsOff' : 'lightsOn');
    SFX.tap();
    try {
      await fetch('/api/pet/light', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 'dev-user-001', lightsOff: newState }),
      });
    } catch { /* silent */ }
  },

  heal: async () => {
    const { pet } = get();
    if (!pet?.isSick) return;
    get().playAction('heal');
    get().showThought('谢谢主人...感觉好多了！');
    SFX.heal();
    try {
      const res = await fetch('/api/pet/heal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 'dev-user-001' }),
      });
      const data = await res.json();
      if (data.stats) {
        const current = get().pet;
        if (current) {
          set({ pet: { ...current, stats: data.stats, mood: data.mood, isSick: false }, attention: null });
        }
      }
    } catch { /* silent */ }
  },

  touch: (zone, gesture) => {
    const { pet } = get();
    const mood = pet?.mood ?? 'content';
    const reaction = getRandomReaction(zone, gesture, mood);

    get().updateStats(reaction.statsEffect);
    get().setAnimation(resolveAnimForCurrentPet(reaction.animation, pet));
    get().showThought(reaction.thought);
    get().syncAction('touch', reaction.statsEffect);
    SFX.tap();

    return reaction;
  },

  playAction: (action) => {
    const { pet } = get();
    const resolved = resolveForCurrentPet(action, pet);
    get().setAnimation(resolved);
  },

  setAnimation: (anim) => {
    set({ currentAnimation: anim });
    if (anim !== 'idle' && anim !== 'walk' && anim !== 'sleep') {
      setTimeout(() => {
        const current = get().currentAnimation;
        if (current === anim) {
          set({ currentAnimation: 'idle' });
        }
      }, 4000);
    }
  },

  showThought: (text, durationMs = 3000) => {
    set({ thoughtBubble: text });
    setTimeout(() => {
      const current = get().thoughtBubble;
      if (current === text) {
        set({ thoughtBubble: null });
      }
    }, durationMs);
  },

  resolveCareCall: () => {
    const { pet } = get();
    if (!pet) return;
    set({ pet: { ...pet, activeCareCall: null } });
  },

  setFloatingPosition: (pos) => set({ floatingPosition: pos }),
}));
