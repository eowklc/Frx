import { createInitialMissionState, syncMissionPeriods } from './missions';
import { MAX_ACCESSORY_LEVEL } from './shopData';
import { GameSettings, PlayerKeyBindings, SaveData } from './types';

const STORAGE_KEY = 'chaos_arena_save_v1';

export const DEFAULT_P1_KEYS: PlayerKeyBindings = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  attack: 'KeyZ',
  skill1: 'KeyX',
  skill2: 'KeyC',
  skill3: 'KeyV',
  block: 'KeyQ',
  dash: 'KeyE',
  rage: 'KeyR',
};

export const DEFAULT_P2_KEYS: PlayerKeyBindings = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  attack: 'KeyP',
  skill1: 'KeyL',
  skill2: 'KeyK',
  skill3: 'KeyJ',
  block: 'KeyO',
  dash: 'KeyI',
  rage: 'KeyU',
};

export const DEFAULT_SETTINGS: GameSettings = {
  p1Keys: { ...DEFAULT_P1_KEYS },
  p2Keys: { ...DEFAULT_P2_KEYS },
  combatEffects: true,
  cameraShake: true,
  screenFlash: true,
  rageEnabled: true,
  weatherEffectsEnabled: true,
  soundEnabled: true,
  musicVolume: 0.45,
  sfxVolume: 0.7,
  graphicsQuality: 'high',
};

export const STARTER_CHARACTER_IDS = [
  'doraemon',
  'baoc',
  'ninja',
  'bo_chien_binh',
  'mit_to_bit',
  'mahoraga',
  'steve',
];

export const DEFAULT_SAVE_DATA: SaveData = {
  coins: 0,
  unlockedCharacters: [...STARTER_CHARACTER_IDS],
  unlockedAccessories: [],
  accessoryLevels: {},
  equippedP1Accessories: [],
  equippedP2Accessories: [],
  settings: DEFAULT_SETTINGS,
  stats: {
    matchesPlayed: 0,
    matchesWon: 0,
    totalKills: 0,
    highestCombo: 0,
    totalDamageDealt: 0,
    totalCrits: 0,
    totalCoinsEarned: 0,
    unlockedAchievements: [],
    bestSurvivalWave: 0,
    kothWins: 0,
    chaosWins: 0,
  },
  missions: createInitialMissionState(),
};

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE_DATA);
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const unlockedChars = Array.from(
      new Set([...STARTER_CHARACTER_IDS, ...(parsed.unlockedCharacters || [])])
    );

    const unlockedAccs = Array.isArray(parsed.unlockedAccessories)
      ? parsed.unlockedAccessories.filter((id): id is string => typeof id === 'string')
      : [];

    const sanitizedLevels: Record<string, number> = {};
    const rawLevels = parsed.accessoryLevels && typeof parsed.accessoryLevels === 'object' ? parsed.accessoryLevels : {};
    for (const accId of unlockedAccs) {
      const rawLvl = Number((rawLevels as Record<string, unknown>)[accId]);
      sanitizedLevels[accId] = Number.isFinite(rawLvl)
        ? Math.max(1, Math.min(MAX_ACCESSORY_LEVEL, Math.floor(rawLvl)))
        : 1;
    }

    const safeNum = (v: unknown, fallback: number, min = 0) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(min, v) : fallback;

    return {
      coins: safeNum(parsed.coins, DEFAULT_SAVE_DATA.coins, 0),
      unlockedCharacters: unlockedChars,
      unlockedAccessories: unlockedAccs,
      accessoryLevels: sanitizedLevels,
      equippedP1Accessories: Array.isArray(parsed.equippedP1Accessories)
        ? parsed.equippedP1Accessories.filter((id) => unlockedAccs.includes(id)).slice(0, 2)
        : [],
      equippedP2Accessories: Array.isArray(parsed.equippedP2Accessories)
        ? parsed.equippedP2Accessories.filter((id) => unlockedAccs.includes(id)).slice(0, 2)
        : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings || {}),
        musicVolume: Math.min(1, safeNum(parsed.settings?.musicVolume, DEFAULT_SETTINGS.musicVolume, 0)),
        sfxVolume: Math.min(1, safeNum(parsed.settings?.sfxVolume, DEFAULT_SETTINGS.sfxVolume, 0)),
        p1Keys: { ...DEFAULT_P1_KEYS, ...(parsed.settings?.p1Keys || {}) },
        p2Keys: { ...DEFAULT_P2_KEYS, ...(parsed.settings?.p2Keys || {}) },
      },
      stats: {
        matchesPlayed: safeNum(parsed.stats?.matchesPlayed, 0),
        matchesWon: safeNum(parsed.stats?.matchesWon, 0),
        totalKills: safeNum(parsed.stats?.totalKills, 0),
        highestCombo: safeNum(parsed.stats?.highestCombo, 0),
        totalDamageDealt: safeNum(parsed.stats?.totalDamageDealt, 0),
        totalCrits: safeNum(parsed.stats?.totalCrits, 0),
        totalCoinsEarned: safeNum(parsed.stats?.totalCoinsEarned, 0),
        unlockedAchievements: Array.isArray(parsed.stats?.unlockedAchievements)
          ? parsed.stats.unlockedAchievements.filter((id): id is string => typeof id === 'string')
          : [],
        bestSurvivalWave: safeNum(parsed.stats?.bestSurvivalWave, 0),
        kothWins: safeNum(parsed.stats?.kothWins, 0),
        chaosWins: safeNum(parsed.stats?.chaosWins, 0),
      },
      missions: syncMissionPeriods(parsed.missions),
    };
  } catch {
    return structuredClone(DEFAULT_SAVE_DATA);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors in restricted storage modes
  }
}

export function formatKeyCode(code: string): string {
  if (!code) return '?';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ArrowUp') return 'UP';
  if (code === 'ArrowDown') return 'DOWN';
  if (code === 'ArrowLeft') return 'LEFT';
  if (code === 'ArrowRight') return 'RIGHT';
  if (code === 'Space') return 'SPACE';
  if (code === 'ShiftLeft') return 'L-SHIFT';
  if (code === 'ShiftRight') return 'R-SHIFT';
  if (code === 'ControlLeft') return 'L-CTRL';
  if (code === 'ControlRight') return 'R-CTRL';
  return code.toUpperCase();
}
