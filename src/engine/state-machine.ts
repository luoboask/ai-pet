import type { PetStats, PetSpecies, Mood, AttentionType, WeatherType } from '@/types/pet';
import { getWeather, getWeatherDrift } from '@/engine/weather-engine';

// Species-specific modifiers — makes each species feel mechanically distinct
export interface SpeciesTraits {
  hungerRate: number;       // multiplier on hunger growth
  happinessDecay: number;   // multiplier on happiness decay
  energyEfficiency: number; // multiplier on energy recovery
  playBonus: number;        // extra happiness from play
  affectionBonus: number;   // extra affection per interaction
  curiosityRate: number;    // multiplier on curiosity growth
}

export const SPECIES_TRAITS: Record<PetSpecies, SpeciesTraits> = {
  dog: { hungerRate: 1.2, happinessDecay: 1.3, energyEfficiency: 1.1, playBonus: 5, affectionBonus: 2, curiosityRate: 0.8 },
  cat: { hungerRate: 0.9, happinessDecay: 0.8, energyEfficiency: 0.9, playBonus: 2, affectionBonus: 1, curiosityRate: 1.3 },
  ai_original: { hungerRate: 1.0, happinessDecay: 1.0, energyEfficiency: 1.2, playBonus: 3, affectionBonus: 1, curiosityRate: 1.1 },
};

export const DEFAULT_STATS: PetStats = {
  hunger: 30,
  happiness: 70,
  energy: 80,
  health: 90,
  affection: 10,
  curiosity: 50,
  experience: 0,
  cleanliness: 80,
};

export function deriveMood(stats: PetStats): Mood {
  if (stats.health < 20) return 'sick';
  if (stats.hunger > 80) return 'hungry';
  if (stats.energy < 20) return 'sleepy';
  if (stats.curiosity > 80 && stats.energy > 40) return 'curious';
  if (stats.happiness > 80 && stats.energy > 50) return 'excited';
  if (stats.happiness > 60) return 'happy';
  if (stats.happiness < 30) return 'sad';
  if (stats.energy < 40) return 'tired';
  return 'content';
}

export function getAttentionType(stats: PetStats, isSick: boolean, poopCount = 0): AttentionType {
  if (isSick) return 'sick';
  if (stats.hunger > 80) return 'hungry';
  if (poopCount >= 3) return 'poop';
  if (stats.cleanliness < 20) return 'dirty';
  if (stats.happiness < 20) return 'sad';
  if (stats.energy < 15) return 'low_energy';
  if (stats.affection < 15) return 'lonely';
  return null;
}

export function shouldGetSick(stats: PetStats, currentlySick: boolean): boolean {
  if (currentlySick) return true;
  if (stats.health < 20) return true;
  if (stats.hunger > 90 && stats.happiness < 20) return true;
  if (stats.health < 35 && Math.random() < 0.15) return true;
  return false;
}

export function shouldDepart(stats: PetStats, isSick: boolean, sickSince: Date | null): boolean {
  if (!isSick || !sickSince) return false;
  const sickHours = (Date.now() - sickSince.getTime()) / 3600000;
  if (sickHours > 48 && stats.health <= 0) return true;
  if (sickHours > 72) return true;
  return false;
}

export const HEAL_EFFECT: Partial<PetStats> = {
  health: 30,
  happiness: 10,
};

export function applyTimeDrift(stats: PetStats, elapsedMinutes: number, isSick = false, poopCount = 0, lightsOff = false, species: PetSpecies = 'cat'): PetStats {
  const driftRate = elapsedMinutes / 60;
  const sickMultiplier = isSick ? 2 : 1;
  const traits = SPECIES_TRAITS[species];
  const hour = new Date().getHours();
  const isNight = hour >= 22 || hour < 6;
  const energyDrift = isSick ? -3 : (isNight && lightsOff ? 8 * traits.energyEfficiency : isNight ? 1 : 2);
  const affectionDecay = stats.affection > 20 ? -1 * driftRate : -0.5 * driftRate;
  const curiosityNet = (4 * traits.curiosityRate - 2) * driftRate;

  const weather = getWeather();
  const wd = getWeatherDrift(weather);

  const cleanlinessBase = -3;
  const cleanlinessWeather = wd.cleanliness ?? 0;
  const cleanlinessDrift = (cleanlinessBase + cleanlinessWeather) * driftRate;

  return clampStats({
    ...stats,
    hunger: stats.hunger + 8 * driftRate * sickMultiplier * traits.hungerRate,
    happiness: stats.happiness - 4 * driftRate * sickMultiplier * traits.happinessDecay - (poopCount > 2 ? 2 * driftRate : 0) + (wd.happiness ?? 0) * driftRate,
    energy: stats.energy + energyDrift * driftRate + (wd.energy ?? 0) * driftRate,
    affection: stats.affection + affectionDecay,
    curiosity: stats.curiosity + curiosityNet + (wd.curiosity ?? 0) * driftRate,
    health: computeHealthDrift(stats, driftRate, isSick, poopCount),
    cleanliness: stats.cleanliness + cleanlinessDrift,
  });
}

function computeHealthDrift(stats: PetStats, driftRate: number, isSick: boolean, poopCount = 0): number {
  let healthDelta = 0;
  if (isSick) healthDelta -= 3 * driftRate;
  if (stats.hunger > 70) healthDelta -= 2 * driftRate;
  if (stats.happiness < 20) healthDelta -= 1 * driftRate;
  if (poopCount >= 4) healthDelta -= 2 * driftRate;
  if (!isSick && stats.hunger < 30 && stats.happiness > 50 && poopCount < 2) healthDelta += 1 * driftRate;
  return stats.health + healthDelta;
}

export function calculatePoopGeneration(elapsedMinutes: number, hungerDecrease: number): number {
  // Roughly 1 poop every 2 hours of normal activity, more if eating a lot
  const timePoop = Math.floor(elapsedMinutes / 120);
  const eatPoop = hungerDecrease > 20 ? 1 : 0;
  return timePoop + eatPoop;
}

/**
 * 应用交互产生的数值变化
 */
export function applyStatsEffect(
  stats: PetStats,
  effect: Partial<PetStats>
): PetStats {
  const result = { ...stats };
  for (const [key, value] of Object.entries(effect)) {
    if (key in result && typeof value === 'number') {
      (result as Record<string, number>)[key] = result[key as keyof PetStats] + value;
    }
  }
  return clampStats(result);
}

export function clampStats(stats: PetStats): PetStats {
  return {
    hunger: clamp(stats.hunger, 0, 100),
    happiness: clamp(stats.happiness, 0, 100),
    energy: clamp(stats.energy, 0, 100),
    health: clamp(stats.health, 0, 100),
    affection: clamp(stats.affection, 0, 100),
    curiosity: clamp(stats.curiosity, 0, 100),
    experience: Math.max(0, stats.experience),
    cleanliness: clamp(stats.cleanliness ?? 80, 0, 100),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export const MEAL_EFFECT: Partial<PetStats> = {
  hunger: -30,
  happiness: 3,
  health: 2,
};

export const SNACK_EFFECT: Partial<PetStats> = {
  hunger: -5,
  happiness: 12,
};

export const PLAY_EFFECT: Partial<PetStats> = {
  happiness: 15,
  energy: -10,
  affection: 3,
  experience: 5,
};

export function getSpeciesPlayEffect(species: PetSpecies): Partial<PetStats> {
  const traits = SPECIES_TRAITS[species];
  return {
    happiness: 15 + traits.playBonus,
    energy: -10,
    affection: 3 + traits.affectionBonus,
    experience: 5,
  };
}

export function getSpeciesMealEffect(species: PetSpecies): Partial<PetStats> {
  const traits = SPECIES_TRAITS[species];
  return {
    hunger: -30 * (1 / traits.hungerRate),
    happiness: 3,
    health: 2,
  };
}

export const CLEAN_EFFECT: Partial<PetStats> = {
  happiness: 5,
  health: 3,
};

export const BATH_EFFECT: Partial<PetStats> = {
  cleanliness: 40,
  happiness: 8,
  health: 3,
};
