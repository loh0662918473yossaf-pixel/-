import { BlockId } from './blocks';
import {
  addItemToInventory,
  getItemCount,
  InventorySlot,
  ITEM_DEFS,
  ItemId,
  removeItemFromInventory,
} from './items';

export interface CraftingRecipe {
  id: string;
  outId: number;
  outCount: number;
  ingredients: Array<{ itemId: number; count: number }>;
  requiresTable: boolean;
}

export interface SmeltingRecipe {
  inId: number;
  outId: number;
  duration: number; // seconds
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  // Basic Timber & Utility
  { id: 'planks_oak', outId: BlockId.Planks, outCount: 4, ingredients: [{ itemId: BlockId.Wood, count: 1 }], requiresTable: false },
  { id: 'planks_birch', outId: BlockId.Planks, outCount: 4, ingredients: [{ itemId: BlockId.BirchWood, count: 1 }], requiresTable: false },
  { id: 'planks_spruce', outId: BlockId.Planks, outCount: 4, ingredients: [{ itemId: BlockId.SpruceWood, count: 1 }], requiresTable: false },
  { id: 'sticks', outId: ItemId.Stick, outCount: 4, ingredients: [{ itemId: BlockId.Planks, count: 2 }], requiresTable: false },
  { id: 'torch', outId: BlockId.Torch, outCount: 4, ingredients: [{ itemId: ItemId.Coal, count: 1 }, { itemId: ItemId.Stick, count: 1 }], requiresTable: false },
  { id: 'crafting_table', outId: BlockId.CraftingTable, outCount: 1, ingredients: [{ itemId: BlockId.Planks, count: 4 }], requiresTable: false },
  { id: 'chest', outId: BlockId.Chest, outCount: 1, ingredients: [{ itemId: BlockId.Planks, count: 8 }], requiresTable: true },
  { id: 'furnace', outId: BlockId.Furnace, outCount: 1, ingredients: [{ itemId: BlockId.Cobblestone, count: 8 }], requiresTable: true },
  { id: 'bucket', outId: ItemId.Bucket, outCount: 1, ingredients: [{ itemId: ItemId.IronIngot, count: 3 }], requiresTable: true },
  { id: 'sandstone', outId: BlockId.Sandstone, outCount: 1, ingredients: [{ itemId: BlockId.Sand, count: 4 }], requiresTable: false },
  { id: 'glowstone', outId: BlockId.Glowstone, outCount: 2, ingredients: [{ itemId: BlockId.Torch, count: 4 }, { itemId: BlockId.Glass, count: 1 }], requiresTable: true },
  { id: 'bread', outId: ItemId.Bread, outCount: 2, ingredients: [{ itemId: ItemId.Apple, count: 2 }], requiresTable: false },

  // Dyed Wool
  { id: 'wool_red', outId: BlockId.WoolRed, outCount: 1, ingredients: [{ itemId: BlockId.WoolWhite, count: 1 }, { itemId: BlockId.RedFlower, count: 1 }], requiresTable: false },
  { id: 'wool_yellow', outId: BlockId.WoolYellow, outCount: 1, ingredients: [{ itemId: BlockId.WoolWhite, count: 1 }, { itemId: BlockId.YellowFlower, count: 1 }], requiresTable: false },
  { id: 'wool_blue', outId: BlockId.WoolBlue, outCount: 1, ingredients: [{ itemId: BlockId.WoolWhite, count: 1 }, { itemId: BlockId.Ice, count: 1 }], requiresTable: false },
  { id: 'wool_green', outId: BlockId.WoolGreen, outCount: 1, ingredients: [{ itemId: BlockId.WoolWhite, count: 1 }, { itemId: BlockId.Leaves, count: 1 }], requiresTable: false },
  { id: 'wool_purple', outId: BlockId.WoolPurple, outCount: 1, ingredients: [{ itemId: BlockId.WoolRed, count: 1 }, { itemId: BlockId.WoolBlue, count: 1 }], requiresTable: false },

  // Wooden Tools
  { id: 'wood_sword', outId: ItemId.WoodSword, outCount: 1, ingredients: [{ itemId: BlockId.Planks, count: 2 }, { itemId: ItemId.Stick, count: 1 }], requiresTable: true },
  { id: 'wood_pick', outId: ItemId.WoodPickaxe, outCount: 1, ingredients: [{ itemId: BlockId.Planks, count: 3 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
  { id: 'wood_axe', outId: ItemId.WoodAxe, outCount: 1, ingredients: [{ itemId: BlockId.Planks, count: 3 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
  { id: 'wood_shovel', outId: ItemId.WoodShovel, outCount: 1, ingredients: [{ itemId: BlockId.Planks, count: 1 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },

  // Stone Tools
  { id: 'stone_sword', outId: ItemId.StoneSword, outCount: 1, ingredients: [{ itemId: BlockId.Cobblestone, count: 2 }, { itemId: ItemId.Stick, count: 1 }], requiresTable: true },
  { id: 'stone_pick', outId: ItemId.StonePickaxe, outCount: 1, ingredients: [{ itemId: BlockId.Cobblestone, count: 3 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
  { id: 'stone_axe', outId: ItemId.StoneAxe, outCount: 1, ingredients: [{ itemId: BlockId.Cobblestone, count: 3 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
  { id: 'stone_shovel', outId: ItemId.StoneShovel, outCount: 1, ingredients: [{ itemId: BlockId.Cobblestone, count: 1 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },

  // Iron Tools
  { id: 'iron_sword', outId: ItemId.IronSword, outCount: 1, ingredients: [{ itemId: ItemId.IronIngot, count: 2 }, { itemId: ItemId.Stick, count: 1 }], requiresTable: true },
  { id: 'iron_pick', outId: ItemId.IronPickaxe, outCount: 1, ingredients: [{ itemId: ItemId.IronIngot, count: 3 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
  { id: 'iron_axe', outId: ItemId.IronAxe, outCount: 1, ingredients: [{ itemId: ItemId.IronIngot, count: 3 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
  { id: 'iron_shovel', outId: ItemId.IronShovel, outCount: 1, ingredients: [{ itemId: ItemId.IronIngot, count: 1 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },

  // Gold Tools
  { id: 'gold_sword', outId: ItemId.GoldSword, outCount: 1, ingredients: [{ itemId: ItemId.GoldIngot, count: 2 }, { itemId: ItemId.Stick, count: 1 }], requiresTable: true },
  { id: 'gold_pick', outId: ItemId.GoldPickaxe, outCount: 1, ingredients: [{ itemId: ItemId.GoldIngot, count: 3 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
  { id: 'gold_axe', outId: ItemId.GoldAxe, outCount: 1, ingredients: [{ itemId: ItemId.GoldIngot, count: 3 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
  { id: 'gold_shovel', outId: ItemId.GoldShovel, outCount: 1, ingredients: [{ itemId: ItemId.GoldIngot, count: 1 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },

  // Diamond Tools
  { id: 'dia_sword', outId: ItemId.DiamondSword, outCount: 1, ingredients: [{ itemId: ItemId.Diamond, count: 2 }, { itemId: ItemId.Stick, count: 1 }], requiresTable: true },
  { id: 'dia_pick', outId: ItemId.DiamondPickaxe, outCount: 1, ingredients: [{ itemId: ItemId.Diamond, count: 3 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
  { id: 'dia_axe', outId: ItemId.DiamondAxe, outCount: 1, ingredients: [{ itemId: ItemId.Diamond, count: 3 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
  { id: 'dia_shovel', outId: ItemId.DiamondShovel, outCount: 1, ingredients: [{ itemId: ItemId.Diamond, count: 1 }, { itemId: ItemId.Stick, count: 2 }], requiresTable: true },
];

export const SMELTING_RECIPES: SmeltingRecipe[] = [
  { inId: BlockId.IronOre, outId: ItemId.IronIngot, duration: 4.5 },
  { inId: BlockId.GoldOre, outId: ItemId.GoldIngot, duration: 4.5 },
  { inId: BlockId.Sand, outId: BlockId.Glass, duration: 3.0 },
  { inId: BlockId.Cobblestone, outId: BlockId.Stone, duration: 3.5 },
  { inId: BlockId.Clay, outId: BlockId.Brick, duration: 3.5 },
  { inId: ItemId.RawMeat, outId: ItemId.CookedMeat, duration: 3.0 },
];

export function canCraftRecipe(recipe: CraftingRecipe, slots: InventorySlot[]): boolean {
  for (const ing of recipe.ingredients) {
    if (getItemCount(slots, ing.itemId) < ing.count) return false;
  }
  return true;
}

export function craftRecipe(recipe: CraftingRecipe, slots: InventorySlot[]): boolean {
  if (!canCraftRecipe(recipe, slots)) return false;
  for (const ing of recipe.ingredients) {
    removeItemFromInventory(slots, ing.itemId, ing.count);
  }
  addItemToInventory(slots, recipe.outId, recipe.outCount);
  return true;
}

export function findSmeltingRecipe(inId: number): SmeltingRecipe | undefined {
  return SMELTING_RECIPES.find((r) => r.inId === inId);
}

export function isFuelItem(itemId: number): boolean {
  return (ITEM_DEFS[itemId]?.fuelSeconds ?? 0) > 0;
}

export interface FurnaceState {
  inputId: number;
  inputCount: number;
  fuelId: number;
  fuelCount: number;
  outputId: number;
  outputCount: number;
  progress: number; // 0..duration
  fuelLeft: number; // seconds left in current fuel unit
  fuelMax: number;
}

export function createEmptyFurnace(): FurnaceState {
  return {
    inputId: 0,
    inputCount: 0,
    fuelId: 0,
    fuelCount: 0,
    outputId: 0,
    outputCount: 0,
    progress: 0,
    fuelLeft: 0,
    fuelMax: 1,
  };
}

export function stepFurnace(f: FurnaceState, dt: number): boolean {
  const recipe = findSmeltingRecipe(f.inputId);
  const canOutput =
    recipe &&
    f.inputCount > 0 &&
    (f.outputId === 0 || (f.outputId === recipe.outId && f.outputCount < 64));

  if (!canOutput) {
    f.progress = 0;
    if (f.fuelLeft > 0) f.fuelLeft = Math.max(0, f.fuelLeft - dt);
    return false;
  }

  // Consume one fuel item if burner is out
  if (f.fuelLeft <= 0) {
    const fuelSecs = ITEM_DEFS[f.fuelId]?.fuelSeconds ?? 0;
    if (f.fuelCount > 0 && fuelSecs > 0) {
      f.fuelCount--;
      if (f.fuelCount <= 0) f.fuelId = 0;
      f.fuelLeft = fuelSecs;
      f.fuelMax = fuelSecs;
    } else {
      f.progress = Math.max(0, f.progress - dt * 0.5);
      return false;
    }
  }

  f.fuelLeft = Math.max(0, f.fuelLeft - dt);
  f.progress += dt;

  if (f.progress >= recipe.duration) {
    f.progress = 0;
    f.inputCount--;
    if (f.inputCount <= 0) f.inputId = 0;
    f.outputId = recipe.outId;
    f.outputCount++;
    return true;
  }
  return false;
}
