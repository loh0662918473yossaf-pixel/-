import {
  DEFAULT_GAME_SETTINGS,
  DEFAULT_WORLD_SETTINGS,
  GameModeType,
  GameSettings,
  isCreativeMode,
  WorldSettings,
} from './config';
import { createStarterInventory, InventorySlot } from './items';
import { createEmptyFurnace, FurnaceState } from './recipes';

export interface SavedWorldMeta {
  id: string;
  name: string;
  seed: number;
  gameMode: GameModeType;
  worldSize: WorldSettings['worldSize'];
  updatedAt: number;
  modifiedBlocks: number;
}

export interface WorldSaveData extends SavedWorldMeta {
  version: 2;
  settings: WorldSettings;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    hp: number;
    maxHp: number;
    hunger: number;
    maxHunger: number;
    flying: boolean;
  };
  timeOfDay: number;
  selectedSlot: number;
  inventorySlots: InventorySlot[];
  furnace: FurnaceState;
  chests: Record<string, InventorySlot[]>;
  diffs: Record<string, number>;
}

interface AndroidWorldBridge {
  listWorlds(): string;
  saveWorld(id: string, json: string): boolean;
  loadWorld(id: string): string | null;
  deleteWorld(id: string): boolean;
}

declare global {
  interface Window {
    AndroidBridge?: AndroidWorldBridge;
  }
}

const INDEX_KEY = 'blockworld_index_v2';
const WORLD_PREFIX = 'blockworld_save_v1_';
const SETTINGS_KEY = 'blockworld_settings_v2';

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'world_1';
}

function getBridge(): AndroidWorldBridge | null {
  return window.AndroidBridge ?? null;
}

export function loadGameSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      soundVolume: typeof parsed.soundVolume === 'number' ? Math.max(0, Math.min(1, parsed.soundVolume)) : DEFAULT_GAME_SETTINGS.soundVolume,
      musicVolume: typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : DEFAULT_GAME_SETTINGS.musicVolume,
      graphicsQuality:
        parsed.graphicsQuality === 'low' || parsed.graphicsQuality === 'balanced' || parsed.graphicsQuality === 'high'
          ? parsed.graphicsQuality
          : DEFAULT_GAME_SETTINGS.graphicsQuality,
      renderDistance: typeof parsed.renderDistance === 'number' ? Math.max(2, Math.min(6, Math.round(parsed.renderDistance))) : DEFAULT_GAME_SETTINGS.renderDistance,
      sensitivity: typeof parsed.sensitivity === 'number' ? Math.max(0.4, Math.min(2.2, parsed.sensitivity)) : DEFAULT_GAME_SETTINGS.sensitivity,
      fov: typeof parsed.fov === 'number' ? Math.max(60, Math.min(95, Math.round(parsed.fov))) : DEFAULT_GAME_SETTINGS.fov,
      invertCamera: Boolean(parsed.invertCamera),
      performanceMode: Boolean(parsed.performanceMode),
      language: parsed.language === 'en' ? 'en' : 'ar',
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota issues
  }
}

export function listSavedWorlds(): SavedWorldMeta[] {
  const bridge = getBridge();
  let rawList: unknown[] = [];
  if (bridge) {
    try {
      const parsed = JSON.parse(bridge.listWorlds());
      if (Array.isArray(parsed)) rawList = parsed;
    } catch {
      rawList = [];
    }
  } else {
    try {
      const raw = localStorage.getItem(INDEX_KEY) || localStorage.getItem('blockworld_index_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) rawList = parsed;
      }
    } catch {
      rawList = [];
    }
  }

  return rawList
    .map((item) => {
      const o = item as Partial<SavedWorldMeta>;
      return {
        id: String(o.id || 'world_1'),
        name: String(o.name || 'Saved World'),
        seed: Number(o.seed || 0),
        gameMode: o.gameMode || 'survival_normal',
        worldSize: o.worldSize || 'medium',
        updatedAt: Number(o.updatedAt || Date.now()),
        modifiedBlocks: Number(o.modifiedBlocks || 0),
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function saveWorldData(data: WorldSaveData): boolean {
  const safeId = sanitizeId(data.id);
  const payload: WorldSaveData = {
    ...data,
    version: 2,
    id: safeId,
    updatedAt: Date.now(),
  };
  const json = JSON.stringify(payload);

  const bridge = getBridge();
  if (bridge) {
    try {
      return bridge.saveWorld(safeId, json);
    } catch {
      return false;
    }
  }

  try {
    localStorage.setItem(WORLD_PREFIX + safeId, json);
    const list = listSavedWorlds().filter((w) => w.id !== safeId);
    list.unshift({
      id: payload.id,
      name: payload.name,
      seed: payload.seed,
      gameMode: payload.gameMode,
      worldSize: payload.worldSize,
      updatedAt: payload.updatedAt,
      modifiedBlocks: payload.modifiedBlocks,
    });
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function loadWorldData(id: string): WorldSaveData | null {
  const safeId = sanitizeId(id);
  const bridge = getBridge();
  let raw: string | null = null;

  if (bridge) {
    try {
      raw = bridge.loadWorld(safeId);
    } catch {
      raw = null;
    }
  } else {
    try {
      raw = localStorage.getItem(WORLD_PREFIX + safeId);
    } catch {
      raw = null;
    }
  }

  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WorldSaveData> & {
      hotbar?: number[];
      inventory?: Record<number, number>;
    };
    if (!parsed || typeof parsed.seed !== 'number' || !parsed.player) return null;

    // Seamless migration from v1 saves to v2
    const settings: WorldSettings = parsed.settings
      ? { ...DEFAULT_WORLD_SETTINGS, ...parsed.settings }
      : {
          ...DEFAULT_WORLD_SETTINGS,
          name: parsed.name || 'Saved World',
          seed: parsed.seed,
          gameMode: parsed.gameMode || 'survival_normal',
          worldSize: parsed.worldSize || 'medium',
        };

    let inventorySlots: InventorySlot[];
    if (Array.isArray(parsed.inventorySlots) && parsed.inventorySlots.length === 36) {
      inventorySlots = parsed.inventorySlots;
    } else {
      inventorySlots = createStarterInventory(isCreativeMode(settings.gameMode));
      if (Array.isArray(parsed.hotbar)) {
        parsed.hotbar.slice(0, 9).forEach((itemId, idx) => {
          if (itemId > 0) {
            const count = parsed.inventory?.[itemId] ?? 32;
            inventorySlots[idx] = { itemId, count: Math.max(1, Math.min(64, count)) };
          }
        });
      }
    }

    return {
      version: 2,
      id: safeId,
      name: settings.name,
      seed: settings.seed,
      gameMode: settings.gameMode,
      worldSize: settings.worldSize,
      updatedAt: parsed.updatedAt || Date.now(),
      modifiedBlocks: parsed.modifiedBlocks || Object.keys(parsed.diffs || {}).length,
      settings,
      player: {
        x: parsed.player.x,
        y: parsed.player.y,
        z: parsed.player.z,
        yaw: parsed.player.yaw ?? 0,
        pitch: parsed.player.pitch ?? 0,
        hp: typeof parsed.player.hp === 'number' ? parsed.player.hp : 20,
        maxHp: typeof parsed.player.maxHp === 'number' ? parsed.player.maxHp : 20,
        hunger: typeof parsed.player.hunger === 'number' ? parsed.player.hunger : 20,
        maxHunger: typeof parsed.player.maxHunger === 'number' ? parsed.player.maxHunger : 20,
        flying: Boolean(parsed.player.flying),
      },
      timeOfDay: typeof parsed.timeOfDay === 'number' ? parsed.timeOfDay : 0.25,
      selectedSlot: Math.max(0, Math.min(8, parsed.selectedSlot || 0)),
      inventorySlots,
      furnace: parsed.furnace ? { ...createEmptyFurnace(), ...parsed.furnace } : createEmptyFurnace(),
      chests: parsed.chests && typeof parsed.chests === 'object' ? parsed.chests : {},
      diffs: parsed.diffs && typeof parsed.diffs === 'object' ? parsed.diffs : {},
    };
  } catch {
    return null;
  }
}

export function deleteWorldData(id: string): boolean {
  const safeId = sanitizeId(id);
  const bridge = getBridge();
  if (bridge) {
    try {
      return bridge.deleteWorld(safeId);
    } catch {
      return false;
    }
  }
  try {
    localStorage.removeItem(WORLD_PREFIX + safeId);
    const list = listSavedWorlds().filter((w) => w.id !== safeId);
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function getLastWorldId(): string | null {
  const worlds = listSavedWorlds();
  return worlds.length > 0 ? worlds[0].id : null;
}
