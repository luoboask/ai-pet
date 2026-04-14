import type { WeatherType, PetStats } from '@/types/pet';

/**
 * Deterministic weather based on date hash.
 * Changes every 4-8 hours; same result for all users at the same time.
 */
export function getWeather(): WeatherType {
  const now = new Date();
  const day = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const slot = Math.floor(now.getHours() / 4);
  const seed = day * 7 + slot * 13;
  const hash = ((seed * 2654435761) >>> 0) % 100;

  if (hash < 35) return 'sunny';
  if (hash < 55) return 'cloudy';
  if (hash < 75) return 'rainy';
  if (hash < 88) return 'windy';
  return 'snowy';
}

export function getWeatherEmoji(w: WeatherType): string {
  const map: Record<WeatherType, string> = {
    sunny: '☀️',
    cloudy: '☁️',
    rainy: '🌧️',
    snowy: '❄️',
    windy: '🍃',
  };
  return map[w];
}

export function getWeatherLabel(w: WeatherType): string {
  const map: Record<WeatherType, string> = {
    sunny: '晴天',
    cloudy: '多云',
    rainy: '下雨',
    snowy: '下雪',
    windy: '大风',
  };
  return map[w];
}

/**
 * Per-hour stat drift caused by weather.
 * Applied as additive modifiers inside applyTimeDrift.
 */
export function getWeatherDrift(weather: WeatherType): Partial<PetStats> {
  switch (weather) {
    case 'sunny':
      return { happiness: 1, energy: 0.5 };
    case 'rainy':
      return { cleanliness: -2, happiness: -1, energy: 1 };
    case 'snowy':
      return { energy: -1, happiness: 2, cleanliness: -1 };
    case 'windy':
      return { curiosity: 2 };
    case 'cloudy':
    default:
      return {};
  }
}

/**
 * Background gradient class for the home page based on weather + time of day.
 */
export function getWeatherGradient(weather: WeatherType, hour: number): string {
  const isNight = hour >= 21 || hour < 6;
  if (isNight) return 'from-indigo-200 to-slate-200';

  switch (weather) {
    case 'sunny':
      return hour < 17 ? 'from-sky-100 to-amber-50' : 'from-orange-100 to-amber-50';
    case 'cloudy':
      return 'from-gray-200 to-stone-100';
    case 'rainy':
      return 'from-slate-300 to-blue-100';
    case 'snowy':
      return 'from-blue-50 to-white';
    case 'windy':
      return 'from-teal-50 to-emerald-50';
    default:
      return 'from-sky-100 to-emerald-50';
  }
}
