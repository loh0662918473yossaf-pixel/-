export const enum BlockId {
  Air = 0,
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  Wood = 4, // Oak Wood
  Sand = 5,
  Water = 6,
  Leaves = 7, // Oak Leaves
  Planks = 8, // Oak Planks
  Cobblestone = 9,
  Glass = 10,
  Brick = 11,
  Glowstone = 12,
  Gravel = 13,
  Bedrock = 14,
  BirchWood = 15,
  SpruceWood = 16,
  BirchLeaves = 17,
  SpruceLeaves = 18,
  Sandstone = 19,
  Obsidian = 20,
  DiamondOre = 21,
  GoldOre = 22,
  IronOre = 23,
  CoalOre = 24,
  Snow = 25,
  Ice = 26,
  Clay = 27,
  WoolWhite = 28,
  WoolRed = 29,
  WoolBlue = 30,
  WoolGreen = 31,
  WoolYellow = 32,
  WoolPurple = 33,
  RedFlower = 34,
  YellowFlower = 35,
  Torch = 36,
  CraftingTable = 37,
  Furnace = 38,
  Chest = 39,
}

export type BlockCategory = 'natural' | 'building' | 'ores' | 'wool' | 'utility';
export type BlockSoundType =
  | 'grass'
  | 'dirt'
  | 'stone'
  | 'wood'
  | 'sand'
  | 'water'
  | 'glass'
  | 'snow'
  | 'wool';
export type ToolKind = 'pickaxe' | 'axe' | 'shovel' | 'sword' | 'none';

export interface BlockDefinition {
  id: BlockId;
  name: string;
  description: string;
  category: BlockCategory;
  solid: boolean;
  transparent: boolean;
  fluid: boolean;
  breakable: boolean;
  placeable: boolean;
  /** Decorative cross-plant or mini-torch model rather than full cube */
  crossMesh?: boolean;
  isTorch?: boolean;
  /** Interactive utility block */
  interactable?: 'crafting_table' | 'furnace' | 'chest';
  hardness: number; // base seconds to break bare-handed
  preferredTool: ToolKind;
  /** Texture tile indices (0..63) in the 8x8 procedural atlas */
  texTop: number;
  texSide: number;
  texBottom: number;
  particleColor: number;
  soundType: BlockSoundType;
  emissive?: boolean;
  lightLevel?: number;
  /** ID dropped when broken (defaults to self) */
  dropItemId?: number;
  inInventory: boolean;
}

export const BLOCK_DEFS: Record<BlockId, BlockDefinition> = {
  [BlockId.Air]: {
    id: BlockId.Air, name: 'Air', description: '', category: 'utility',
    solid: false, transparent: true, fluid: false, breakable: false, placeable: false,
    hardness: 0, preferredTool: 'none', texTop: 0, texSide: 0, texBottom: 0,
    particleColor: 0xffffff, soundType: 'grass', inInventory: false,
  },
  [BlockId.Grass]: {
    id: BlockId.Grass, name: 'Grass Block', description: 'Lush surface soil', category: 'natural',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.3, preferredTool: 'shovel', texTop: 0, texSide: 1, texBottom: 2,
    particleColor: 0x55a832, soundType: 'grass', dropItemId: BlockId.Dirt, inInventory: true,
  },
  [BlockId.Dirt]: {
    id: BlockId.Dirt, name: 'Dirt', description: 'Earthy terrain soil', category: 'natural',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.25, preferredTool: 'shovel', texTop: 2, texSide: 2, texBottom: 2,
    particleColor: 0x866043, soundType: 'dirt', inInventory: true,
  },
  [BlockId.Stone]: {
    id: BlockId.Stone, name: 'Stone', description: 'Solid rock stratum', category: 'natural',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.72, preferredTool: 'pickaxe', texTop: 3, texSide: 3, texBottom: 3,
    particleColor: 0x8c8f92, soundType: 'stone', dropItemId: BlockId.Cobblestone, inInventory: true,
  },
  [BlockId.Wood]: {
    id: BlockId.Wood, name: 'Oak Wood', description: 'Sturdy oak trunk log', category: 'natural',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.5, preferredTool: 'axe', texTop: 5, texSide: 4, texBottom: 5,
    particleColor: 0x7b5634, soundType: 'wood', inInventory: true,
  },
  [BlockId.Sand]: {
    id: BlockId.Sand, name: 'Sand', description: 'Warm shore grains — smelts to glass', category: 'natural',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.22, preferredTool: 'shovel', texTop: 6, texSide: 6, texBottom: 6,
    particleColor: 0xdfd39b, soundType: 'sand', inInventory: true,
  },
  [BlockId.Water]: {
    id: BlockId.Water, name: 'Water', description: 'Flowing cool water', category: 'natural',
    solid: false, transparent: true, fluid: true, breakable: false, placeable: true,
    hardness: 0.1, preferredTool: 'none', texTop: 7, texSide: 7, texBottom: 7,
    particleColor: 0x2f8be6, soundType: 'water', inInventory: true,
  },
  [BlockId.Leaves]: {
    id: BlockId.Leaves, name: 'Oak Leaves', description: 'Lush oak canopy foliage', category: 'natural',
    solid: true, transparent: true, fluid: false, breakable: true, placeable: true,
    hardness: 0.16, preferredTool: 'none', texTop: 8, texSide: 8, texBottom: 8,
    particleColor: 0x3b8c2a, soundType: 'grass', inInventory: true,
  },
  [BlockId.Planks]: {
    id: BlockId.Planks, name: 'Oak Planks', description: 'Crafted timber boards', category: 'building',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.42, preferredTool: 'axe', texTop: 9, texSide: 9, texBottom: 9,
    particleColor: 0xb68b52, soundType: 'wood', inInventory: true,
  },
  [BlockId.Cobblestone]: {
    id: BlockId.Cobblestone, name: 'Cobblestone', description: 'Rough masonry stone', category: 'building',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.75, preferredTool: 'pickaxe', texTop: 10, texSide: 10, texBottom: 10,
    particleColor: 0x767a7e, soundType: 'stone', inInventory: true,
  },
  [BlockId.Glass]: {
    id: BlockId.Glass, name: 'Glass', description: 'Clear smelted pane', category: 'building',
    solid: true, transparent: true, fluid: false, breakable: true, placeable: true,
    hardness: 0.18, preferredTool: 'none', texTop: 11, texSide: 11, texBottom: 11,
    particleColor: 0xcbefff, soundType: 'glass', inInventory: true,
  },
  [BlockId.Brick]: {
    id: BlockId.Brick, name: 'Bricks', description: 'Baked clay masonry', category: 'building',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.7, preferredTool: 'pickaxe', texTop: 12, texSide: 12, texBottom: 12,
    particleColor: 0xa64e3d, soundType: 'stone', inInventory: true,
  },
  [BlockId.Glowstone]: {
    id: BlockId.Glowstone, name: 'Glowstone', description: 'Bright luminous crystal block', category: 'utility',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.3, preferredTool: 'pickaxe', texTop: 13, texSide: 13, texBottom: 13,
    particleColor: 0xffd56a, soundType: 'glass', emissive: true, lightLevel: 12, inInventory: true,
  },
  [BlockId.Gravel]: {
    id: BlockId.Gravel, name: 'Gravel', description: 'Loose riverbed pebbles', category: 'natural',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.28, preferredTool: 'shovel', texTop: 14, texSide: 14, texBottom: 14,
    particleColor: 0x89847f, soundType: 'sand', inInventory: true,
  },
  [BlockId.Bedrock]: {
    id: BlockId.Bedrock, name: 'Bedrock', description: 'Unbreakable world floor', category: 'utility',
    solid: true, transparent: false, fluid: false, breakable: false, placeable: false,
    hardness: 999, preferredTool: 'none', texTop: 15, texSide: 15, texBottom: 15,
    particleColor: 0x3a3a3d, soundType: 'stone', inInventory: false,
  },
  [BlockId.BirchWood]: {
    id: BlockId.BirchWood, name: 'Birch Wood', description: 'Pale silver-barked timber', category: 'natural',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.5, preferredTool: 'axe', texTop: 17, texSide: 16, texBottom: 17,
    particleColor: 0xe3dfd4, soundType: 'wood', inInventory: true,
  },
  [BlockId.SpruceWood]: {
    id: BlockId.SpruceWood, name: 'Spruce Wood', description: 'Dark highland pine log', category: 'natural',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.5, preferredTool: 'axe', texTop: 19, texSide: 18, texBottom: 19,
    particleColor: 0x4d3420, soundType: 'wood', inInventory: true,
  },
  [BlockId.BirchLeaves]: {
    id: BlockId.BirchLeaves, name: 'Birch Leaves', description: 'Bright golden-green foliage', category: 'natural',
    solid: true, transparent: true, fluid: false, breakable: true, placeable: true,
    hardness: 0.16, preferredTool: 'none', texTop: 20, texSide: 20, texBottom: 20,
    particleColor: 0x7cb048, soundType: 'grass', inInventory: true,
  },
  [BlockId.SpruceLeaves]: {
    id: BlockId.SpruceLeaves, name: 'Spruce Leaves', description: 'Deep evergreen pine needles', category: 'natural',
    solid: true, transparent: true, fluid: false, breakable: true, placeable: true,
    hardness: 0.16, preferredTool: 'none', texTop: 21, texSide: 21, texBottom: 21,
    particleColor: 0x2a5c3a, soundType: 'grass', inInventory: true,
  },
  [BlockId.Sandstone]: {
    id: BlockId.Sandstone, name: 'Sandstone', description: 'Compressed golden desert rock', category: 'building',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.62, preferredTool: 'pickaxe', texTop: 23, texSide: 22, texBottom: 23,
    particleColor: 0xd9c78f, soundType: 'stone', inInventory: true,
  },
  [BlockId.Obsidian]: {
    id: BlockId.Obsidian, name: 'Obsidian', description: 'Dense volcanic glass block', category: 'building',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 1.6, preferredTool: 'pickaxe', texTop: 24, texSide: 24, texBottom: 24,
    particleColor: 0x2d1f47, soundType: 'stone', inInventory: true,
  },
  [BlockId.DiamondOre]: {
    id: BlockId.DiamondOre, name: 'Diamond Ore', description: 'Rare sparkling cyan crystal ore', category: 'ores',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 1.05, preferredTool: 'pickaxe', texTop: 25, texSide: 25, texBottom: 25,
    particleColor: 0x5be8ff, soundType: 'stone', dropItemId: 104 /* Diamond */, inInventory: true,
  },
  [BlockId.GoldOre]: {
    id: BlockId.GoldOre, name: 'Gold Ore', description: 'Smelts into Gold Ingots', category: 'ores',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.9, preferredTool: 'pickaxe', texTop: 26, texSide: 26, texBottom: 26,
    particleColor: 0xf4c842, soundType: 'stone', inInventory: true,
  },
  [BlockId.IronOre]: {
    id: BlockId.IronOre, name: 'Iron Ore', description: 'Smelts into Iron Ingots', category: 'ores',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.85, preferredTool: 'pickaxe', texTop: 27, texSide: 27, texBottom: 27,
    particleColor: 0xd9a88b, soundType: 'stone', inInventory: true,
  },
  [BlockId.CoalOre]: {
    id: BlockId.CoalOre, name: 'Coal Ore', description: 'Drops Coal for torches & smelting', category: 'ores',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.72, preferredTool: 'pickaxe', texTop: 28, texSide: 28, texBottom: 28,
    particleColor: 0x3b3d42, soundType: 'stone', dropItemId: 101 /* Coal */, inInventory: true,
  },
  [BlockId.Snow]: {
    id: BlockId.Snow, name: 'Snow', description: 'Crisp mountain snow', category: 'natural',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.18, preferredTool: 'shovel', texTop: 29, texSide: 29, texBottom: 29,
    particleColor: 0xf2f7fc, soundType: 'snow', inInventory: true,
  },
  [BlockId.Ice]: {
    id: BlockId.Ice, name: 'Ice', description: 'Translucent frozen block', category: 'natural',
    solid: true, transparent: true, fluid: false, breakable: true, placeable: true,
    hardness: 0.25, preferredTool: 'pickaxe', texTop: 30, texSide: 30, texBottom: 30,
    particleColor: 0x9ed8ff, soundType: 'glass', inInventory: true,
  },
  [BlockId.Clay]: {
    id: BlockId.Clay, name: 'Clay', description: 'Smelts into Bricks', category: 'natural',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.28, preferredTool: 'shovel', texTop: 31, texSide: 31, texBottom: 31,
    particleColor: 0x9ea5b3, soundType: 'dirt', inInventory: true,
  },
  [BlockId.WoolWhite]: {
    id: BlockId.WoolWhite, name: 'White Wool', description: 'Soft woven wool block', category: 'wool',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.22, preferredTool: 'none', texTop: 32, texSide: 32, texBottom: 32,
    particleColor: 0xf0f0f0, soundType: 'wool', inInventory: true,
  },
  [BlockId.WoolRed]: {
    id: BlockId.WoolRed, name: 'Red Wool', description: 'Dyed crimson wool block', category: 'wool',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.22, preferredTool: 'none', texTop: 33, texSide: 33, texBottom: 33,
    particleColor: 0xc93b36, soundType: 'wool', inInventory: true,
  },
  [BlockId.WoolBlue]: {
    id: BlockId.WoolBlue, name: 'Blue Wool', description: 'Dyed royal blue wool block', category: 'wool',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.22, preferredTool: 'none', texTop: 34, texSide: 34, texBottom: 34,
    particleColor: 0x3866c4, soundType: 'wool', inInventory: true,
  },
  [BlockId.WoolGreen]: {
    id: BlockId.WoolGreen, name: 'Green Wool', description: 'Dyed meadow green wool block', category: 'wool',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.22, preferredTool: 'none', texTop: 35, texSide: 35, texBottom: 35,
    particleColor: 0x4b993a, soundType: 'wool', inInventory: true,
  },
  [BlockId.WoolYellow]: {
    id: BlockId.WoolYellow, name: 'Yellow Wool', description: 'Dyed sunny gold wool block', category: 'wool',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.22, preferredTool: 'none', texTop: 36, texSide: 36, texBottom: 36,
    particleColor: 0xebd142, soundType: 'wool', inInventory: true,
  },
  [BlockId.WoolPurple]: {
    id: BlockId.WoolPurple, name: 'Purple Wool', description: 'Dyed violet wool block', category: 'wool',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    hardness: 0.22, preferredTool: 'none', texTop: 37, texSide: 37, texBottom: 37,
    particleColor: 0x8a48b8, soundType: 'wool', inInventory: true,
  },
  [BlockId.RedFlower]: {
    id: BlockId.RedFlower, name: 'Poppy', description: 'Wild red meadow flower', category: 'natural',
    solid: false, transparent: true, fluid: false, breakable: true, placeable: true, crossMesh: true,
    hardness: 0.08, preferredTool: 'none', texTop: 38, texSide: 38, texBottom: 38,
    particleColor: 0xe63b3b, soundType: 'grass', inInventory: true,
  },
  [BlockId.YellowFlower]: {
    id: BlockId.YellowFlower, name: 'Dandelion', description: 'Bright golden wildflower', category: 'natural',
    solid: false, transparent: true, fluid: false, breakable: true, placeable: true, crossMesh: true,
    hardness: 0.08, preferredTool: 'none', texTop: 39, texSide: 39, texBottom: 39,
    particleColor: 0xf7d836, soundType: 'grass', inInventory: true,
  },
  [BlockId.Torch]: {
    id: BlockId.Torch, name: 'Torch', description: 'Casts warm flickering light', category: 'utility',
    solid: false, transparent: true, fluid: false, breakable: true, placeable: true, isTorch: true,
    hardness: 0.08, preferredTool: 'none', texTop: 40, texSide: 40, texBottom: 40,
    particleColor: 0xffb84d, soundType: 'wood', emissive: true, lightLevel: 14, inInventory: true,
  },
  [BlockId.CraftingTable]: {
    id: BlockId.CraftingTable, name: 'Crafting Table', description: 'Tap Use/Place while looking at it to craft', category: 'utility',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    interactable: 'crafting_table',
    hardness: 0.45, preferredTool: 'axe', texTop: 41, texSide: 42, texBottom: 9,
    particleColor: 0x9c6b3b, soundType: 'wood', inInventory: true,
  },
  [BlockId.Furnace]: {
    id: BlockId.Furnace, name: 'Furnace', description: 'Smelt ores & cook meat', category: 'utility',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    interactable: 'furnace',
    hardness: 0.72, preferredTool: 'pickaxe', texTop: 44, texSide: 43, texBottom: 44,
    particleColor: 0x767a7e, soundType: 'stone', inInventory: true,
  },
  [BlockId.Chest]: {
    id: BlockId.Chest, name: 'Chest', description: 'Stores extra items securely', category: 'utility',
    solid: true, transparent: false, fluid: false, breakable: true, placeable: true,
    interactable: 'chest',
    hardness: 0.48, preferredTool: 'axe', texTop: 46, texSide: 45, texBottom: 46,
    particleColor: 0xa67332, soundType: 'wood', inInventory: true,
  },
};

export const INVENTORY_BLOCKS: BlockDefinition[] = Object.values(BLOCK_DEFS).filter(
  (b) => b.inInventory
);

export function isBlockSolid(id: BlockId): boolean {
  return BLOCK_DEFS[id]?.solid ?? false;
}

export function isBlockOpaque(id: BlockId): boolean {
  const def = BLOCK_DEFS[id];
  return def ? !def.transparent : false;
}

export function isBlockFluid(id: BlockId): boolean {
  return BLOCK_DEFS[id]?.fluid ?? false;
}
