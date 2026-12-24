import { BLOCK_DEFS, BlockId, ToolKind } from './blocks';

/**
 * Unified Item IDs:
 * 1..99   -> Blocks (matching BlockId directly)
 * 100+    -> Materials, Food, Tools, Weapons, Buckets
 */
export const enum ItemId {
  Stick = 100,
  Coal = 101,
  IronIngot = 102,
  GoldIngot = 103,
  Diamond = 104,
  Apple = 105,
  Bread = 106,
  RawMeat = 107,
  CookedMeat = 108,
  Bucket = 109,
  WaterBucket = 110,

  WoodSword = 120,
  StoneSword = 121,
  IronSword = 122,
  GoldSword = 123,
  DiamondSword = 124,

  WoodPickaxe = 130,
  StonePickaxe = 131,
  IronPickaxe = 132,
  GoldPickaxe = 133,
  DiamondPickaxe = 134,

  WoodAxe = 140,
  StoneAxe = 141,
  IronAxe = 142,
  GoldAxe = 143,
  DiamondAxe = 144,

  WoodShovel = 150,
  StoneShovel = 151,
  IronShovel = 152,
  GoldShovel = 153,
  DiamondShovel = 154,
}

export type ItemCategory = 'natural' | 'building' | 'ores' | 'wool' | 'tools' | 'food' | 'utility';

export type ToolTier = 'wood' | 'stone' | 'iron' | 'gold' | 'diamond';

export interface ItemDefinition {
  id: number;
  name: string;
  description: string;
  category: ItemCategory;
  maxStack: number;
  isBlock: boolean;
  blockId?: BlockId;
  toolKind?: ToolKind;
  toolTier?: ToolTier;
  /** Multiplier on preferred block mining speed */
  miningSpeed?: number;
  /** Melee damage against mobs */
  attackDamage?: number;
  /** Food hunger restored (out of 20) */
  hungerRestore?: number;
  /** Food HP restored (out of 20) */
  healthRestore?: number;
  /** Fuel seconds inside furnace */
  fuelSeconds?: number;
  /** Visual tint color for pixel sprite generation */
  tint?: string;
}

const TIER_STATS: Record<ToolTier, { speed: number; sword: number; tool: number; label: string; color: string }> = {
  wood: { speed: 1.9, sword: 4, tool: 2, label: 'Wooden', color: '#a87a43' },
  stone: { speed: 2.9, sword: 5, tool: 3, label: 'Stone', color: '#9aa0a6' },
  iron: { speed: 4.2, sword: 6, tool: 4, label: 'Iron', color: '#e2e6eb' },
  gold: { speed: 5.5, sword: 5, tool: 3, label: 'Gold', color: '#f7d24f' },
  diamond: { speed: 6.4, sword: 8, tool: 5, label: 'Diamond', color: '#58e8f5' },
};

function makeTool(
  id: ItemId,
  tier: ToolTier,
  kind: 'sword' | 'pickaxe' | 'axe' | 'shovel'
): ItemDefinition {
  const s = TIER_STATS[tier];
  const labelKind = kind[0].toUpperCase() + kind.slice(1);
  return {
    id,
    name: `${s.label} ${labelKind}`,
    description:
      kind === 'sword'
        ? `Deals ${s.sword} attack damage`
        : `${s.speed.toFixed(1)}× speed on ${kind === 'pickaxe' ? 'stone & ores' : kind === 'axe' ? 'wood & planks' : 'dirt, sand & snow'}`,
    category: 'tools',
    maxStack: 1,
    isBlock: false,
    toolKind: kind,
    toolTier: tier,
    miningSpeed: kind === 'sword' ? 1.2 : s.speed,
    attackDamage: kind === 'sword' ? s.sword : s.tool,
    tint: s.color,
  };
}

const NON_BLOCK_ITEMS: Record<number, ItemDefinition> = {
  [ItemId.Stick]: {
    id: ItemId.Stick, name: 'Stick', description: 'Essential handle for tools & torches',
    category: 'utility', maxStack: 64, isBlock: false, fuelSeconds: 5, tint: '#9c6e3b',
  },
  [ItemId.Coal]: {
    id: ItemId.Coal, name: 'Coal', description: 'Long-burning furnace fuel & torch ingredient',
    category: 'ores', maxStack: 64, isBlock: false, fuelSeconds: 40, tint: '#33363b',
  },
  [ItemId.IronIngot]: {
    id: ItemId.IronIngot, name: 'Iron Ingot', description: 'Refined iron for durable gear',
    category: 'ores', maxStack: 64, isBlock: false, tint: '#e4e7ec',
  },
  [ItemId.GoldIngot]: {
    id: ItemId.GoldIngot, name: 'Gold Ingot', description: 'Lustrous precious metal',
    category: 'ores', maxStack: 64, isBlock: false, tint: '#f7cc45',
  },
  [ItemId.Diamond]: {
    id: ItemId.Diamond, name: 'Diamond', description: 'Ultra-hard gem for top-tier gear',
    category: 'ores', maxStack: 64, isBlock: false, tint: '#4ee6fa',
  },
  [ItemId.Apple]: {
    id: ItemId.Apple, name: 'Apple', description: 'Crisp orchard snack (+4 hunger, +2 HP)',
    category: 'food', maxStack: 64, isBlock: false, hungerRestore: 4, healthRestore: 2, tint: '#db3737',
  },
  [ItemId.Bread]: {
    id: ItemId.Bread, name: 'Bread', description: 'Hearty loaf (+6 hunger, +4 HP)',
    category: 'food', maxStack: 64, isBlock: false, hungerRestore: 6, healthRestore: 4, tint: '#d99e4c',
  },
  [ItemId.RawMeat]: {
    id: ItemId.RawMeat, name: 'Raw Meat', description: 'Cook in Furnace for better healing (+3 hunger)',
    category: 'food', maxStack: 64, isBlock: false, hungerRestore: 3, healthRestore: 1, tint: '#c45a56',
  },
  [ItemId.CookedMeat]: {
    id: ItemId.CookedMeat, name: 'Cooked Meat', description: 'Savory meal (+8 hunger, +6 HP)',
    category: 'food', maxStack: 64, isBlock: false, hungerRestore: 8, healthRestore: 6, tint: '#8f4c2e',
  },
  [ItemId.Bucket]: {
    id: ItemId.Bucket, name: 'Empty Bucket', description: 'Scoop up water with Place/Use',
    category: 'utility', maxStack: 1, isBlock: false, tint: '#bcc4ce',
  },
  [ItemId.WaterBucket]: {
    id: ItemId.WaterBucket, name: 'Water Bucket', description: 'Places a water source block',
    category: 'utility', maxStack: 1, isBlock: false, tint: '#3898f0',
  },

  [ItemId.WoodSword]: makeTool(ItemId.WoodSword, 'wood', 'sword'),
  [ItemId.StoneSword]: makeTool(ItemId.StoneSword, 'stone', 'sword'),
  [ItemId.IronSword]: makeTool(ItemId.IronSword, 'iron', 'sword'),
  [ItemId.GoldSword]: makeTool(ItemId.GoldSword, 'gold', 'sword'),
  [ItemId.DiamondSword]: makeTool(ItemId.DiamondSword, 'diamond', 'sword'),

  [ItemId.WoodPickaxe]: makeTool(ItemId.WoodPickaxe, 'wood', 'pickaxe'),
  [ItemId.StonePickaxe]: makeTool(ItemId.StonePickaxe, 'stone', 'pickaxe'),
  [ItemId.IronPickaxe]: makeTool(ItemId.IronPickaxe, 'iron', 'pickaxe'),
  [ItemId.GoldPickaxe]: makeTool(ItemId.GoldPickaxe, 'gold', 'pickaxe'),
  [ItemId.DiamondPickaxe]: makeTool(ItemId.DiamondPickaxe, 'diamond', 'pickaxe'),

  [ItemId.WoodAxe]: makeTool(ItemId.WoodAxe, 'wood', 'axe'),
  [ItemId.StoneAxe]: makeTool(ItemId.StoneAxe, 'stone', 'axe'),
  [ItemId.IronAxe]: makeTool(ItemId.IronAxe, 'iron', 'axe'),
  [ItemId.GoldAxe]: makeTool(ItemId.GoldAxe, 'gold', 'axe'),
  [ItemId.DiamondAxe]: makeTool(ItemId.DiamondAxe, 'diamond', 'axe'),

  [ItemId.WoodShovel]: makeTool(ItemId.WoodShovel, 'wood', 'shovel'),
  [ItemId.StoneShovel]: makeTool(ItemId.StoneShovel, 'stone', 'shovel'),
  [ItemId.IronShovel]: makeTool(ItemId.IronShovel, 'iron', 'shovel'),
  [ItemId.GoldShovel]: makeTool(ItemId.GoldShovel, 'gold', 'shovel'),
  [ItemId.DiamondShovel]: makeTool(ItemId.DiamondShovel, 'diamond', 'shovel'),
};

export const ITEM_DEFS: Record<number, ItemDefinition> = {};

// Populate all inventory blocks into unified ITEM_DEFS
for (const b of Object.values(BLOCK_DEFS)) {
  if (!b.inInventory) continue;
  const fuel =
    b.id === BlockId.Wood || b.id === BlockId.BirchWood || b.id === BlockId.SpruceWood
      ? 16
      : b.id === BlockId.Planks
      ? 12
      : undefined;
  ITEM_DEFS[b.id] = {
    id: b.id,
    name: b.name,
    description: b.description,
    category: b.category,
    maxStack: 64,
    isBlock: true,
    blockId: b.id,
    fuelSeconds: fuel,
  };
}
for (const [k, v] of Object.entries(NON_BLOCK_ITEMS)) {
  ITEM_DEFS[Number(k)] = v;
}

export const ALL_ITEMS: ItemDefinition[] = Object.values(ITEM_DEFS);

export interface InventorySlot {
  itemId: number; // 0 = empty
  count: number;
}

export const INVENTORY_SIZE = 36; // Slots 0..8 = Hotbar, 9..35 = Backpack

export function createEmptyInventory(): InventorySlot[] {
  return Array.from({ length: INVENTORY_SIZE }, () => ({ itemId: 0, count: 0 }));
}

export function createStarterInventory(isCreative: boolean): InventorySlot[] {
  const slots = createEmptyInventory();
  if (isCreative) {
    const starter: Array<[number, number]> = [
      [BlockId.Grass, 64],
      [BlockId.Dirt, 64],
      [BlockId.Stone, 64],
      [BlockId.Wood, 64],
      [BlockId.Planks, 64],
      [BlockId.Cobblestone, 64],
      [BlockId.Glass, 64],
      [BlockId.Torch, 64],
      [ItemId.DiamondSword, 1],
    ];
    starter.forEach(([id, c], i) => {
      slots[i] = { itemId: id, count: c };
    });
    // Also fill backpack with handy items/blocks
    const extras: Array<[number, number]> = [
      [BlockId.BirchWood, 64],
      [BlockId.SpruceWood, 64],
      [BlockId.Sand, 64],
      [BlockId.Sandstone, 64],
      [BlockId.Water, 64],
      [BlockId.Brick, 64],
      [BlockId.Glowstone, 64],
      [BlockId.Obsidian, 64],
      [BlockId.Snow, 64],
      [BlockId.Ice, 64],
      [BlockId.Clay, 64],
      [BlockId.DiamondOre, 64],
      [BlockId.GoldOre, 64],
      [BlockId.IronOre, 64],
      [BlockId.CoalOre, 64],
      [BlockId.WoolRed, 64],
      [BlockId.WoolBlue, 64],
      [BlockId.WoolYellow, 64],
      [BlockId.CraftingTable, 16],
      [BlockId.Furnace, 16],
      [BlockId.Chest, 16],
      [ItemId.DiamondPickaxe, 1],
      [ItemId.DiamondAxe, 1],
      [ItemId.DiamondShovel, 1],
      [ItemId.WaterBucket, 1],
      [ItemId.Bread, 16],
      [ItemId.CookedMeat, 16],
    ];
    extras.forEach(([id, c], i) => {
      if (9 + i < INVENTORY_SIZE) slots[9 + i] = { itemId: id, count: c };
    });
  } else {
    const starter: Array<[number, number]> = [
      [ItemId.WoodSword, 1],
      [ItemId.WoodPickaxe, 1],
      [ItemId.WoodAxe, 1],
      [BlockId.Torch, 12],
      [BlockId.Planks, 24],
      [BlockId.Cobblestone, 16],
      [ItemId.Apple, 6],
      [ItemId.Bread, 4],
      [BlockId.CraftingTable, 1],
    ];
    starter.forEach(([id, c], i) => {
      slots[i] = { itemId: id, count: c };
    });
    slots[9] = { itemId: BlockId.Furnace, count: 1 };
    slots[10] = { itemId: BlockId.Chest, count: 1 };
    slots[11] = { itemId: ItemId.Bucket, count: 1 };
    slots[12] = { itemId: ItemId.Coal, count: 8 };
    slots[13] = { itemId: ItemId.Stick, count: 12 };
    slots[14] = { itemId: BlockId.Wood, count: 8 };
  }
  return slots;
}

export function getItemCount(slots: InventorySlot[], itemId: number): number {
  let sum = 0;
  for (const s of slots) {
    if (s.itemId === itemId) sum += s.count;
  }
  return sum;
}

export function addItemToInventory(
  slots: InventorySlot[],
  itemId: number,
  amount: number
): number {
  const def = ITEM_DEFS[itemId];
  if (!def || amount <= 0) return amount;
  let remaining = amount;

  // Stack onto existing slots first
  if (def.maxStack > 1) {
    for (const s of slots) {
      if (remaining <= 0) break;
      if (s.itemId === itemId && s.count < def.maxStack) {
        const take = Math.min(remaining, def.maxStack - s.count);
        s.count += take;
        remaining -= take;
      }
    }
  }

  // Fill empty slots next
  for (const s of slots) {
    if (remaining <= 0) break;
    if (s.itemId === 0 || s.count <= 0) {
      const take = Math.min(remaining, def.maxStack);
      s.itemId = itemId;
      s.count = take;
      remaining -= take;
    }
  }
  return remaining;
}

export function removeItemFromInventory(
  slots: InventorySlot[],
  itemId: number,
  amount: number
): boolean {
  if (getItemCount(slots, itemId) < amount) return false;
  let remaining = amount;
  for (let i = slots.length - 1; i >= 0 && remaining > 0; i--) {
    const s = slots[i];
    if (s.itemId === itemId) {
      const take = Math.min(remaining, s.count);
      s.count -= take;
      remaining -= take;
      if (s.count <= 0) {
        s.itemId = 0;
        s.count = 0;
      }
    }
  }
  return true;
}

export function getMiningMultiplier(heldItemId: number, blockId: BlockId): number {
  const blockDef = BLOCK_DEFS[blockId];
  const itemDef = ITEM_DEFS[heldItemId];
  if (!blockDef || !itemDef) return 1;
  if (itemDef.toolKind && itemDef.toolKind === blockDef.preferredTool) {
    return itemDef.miningSpeed ?? 1;
  }
  return 1;
}

export function getAttackDamage(heldItemId: number): number {
  const itemDef = ITEM_DEFS[heldItemId];
  return itemDef?.attackDamage ?? 2;
}
