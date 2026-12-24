export type GameModeType =
  | 'survival_easy'
  | 'survival_normal'
  | 'survival_hard'
  | 'creative';

export type WorldSizeKey = 'small' | 'medium' | 'large';
export type WeatherMode = 'clear' | 'rain' | 'snow' | 'auto';
export type GraphicsQuality = 'low' | 'balanced' | 'high';
export type LanguageSetting = 'ar' | 'en';

export interface WorldSettings {
  name: string;
  seed: number;
  gameMode: GameModeType;
  worldSize: WorldSizeKey;
  dayNightCycle: boolean;
  spawnEnemies: boolean;
  spawnAnimals: boolean;
  weather: WeatherMode;
}

export interface GameSettings {
  soundVolume: number; // 0..1
  musicVolume: number; // 0..1
  graphicsQuality: GraphicsQuality;
  renderDistance: number; // chunks (2..6)
  sensitivity: number; // 0.4..2.2
  fov: number; // 60..95
  invertCamera: boolean;
  performanceMode: boolean;
  language: LanguageSetting;
}

export const WORLD_SIZE_DIMS: Record<WorldSizeKey, number> = {
  small: 64,
  medium: 80,
  large: 112,
};

export const DEFAULT_WORLD_SETTINGS: WorldSettings = {
  name: 'الوادي الأخضر',
  seed: 202607,
  gameMode: 'survival_normal',
  worldSize: 'medium',
  dayNightCycle: true,
  spawnEnemies: true,
  spawnAnimals: true,
  weather: 'auto',
};

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  soundVolume: 0.75,
  musicVolume: 0.35,
  graphicsQuality: 'balanced',
  renderDistance: 4,
  sensitivity: 1.0,
  fov: 74,
  invertCamera: false,
  performanceMode: false,
  language: 'ar',
};

export const GAME_MODE_INFO: Record<
  GameModeType,
  { label: string; short: string; enemyDamage: number; enemyCap: number; isCreative: boolean }
> = {
  survival_easy: {
    label: 'Survival Easy',
    short: 'Easy',
    enemyDamage: 1,
    enemyCap: 4,
    isCreative: false,
  },
  survival_normal: {
    label: 'Survival Normal',
    short: 'Normal',
    enemyDamage: 2,
    enemyCap: 7,
    isCreative: false,
  },
  survival_hard: {
    label: 'Survival Hard',
    short: 'Hard',
    enemyDamage: 4,
    enemyCap: 11,
    isCreative: false,
  },
  creative: {
    label: 'Creative',
    short: 'Creative',
    enemyDamage: 0,
    enemyCap: 0,
    isCreative: true,
  },
};

export function isCreativeMode(mode: GameModeType): boolean {
  return mode === 'creative';
}
