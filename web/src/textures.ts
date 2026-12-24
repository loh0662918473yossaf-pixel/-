import { BLOCK_DEFS, BlockId } from './blocks';
import { ITEM_DEFS, ItemId } from './items';
import { createRng } from './noise';

export const ATLAS_TILES = 8; // 8x8 grid = 64 tiles
export const TILE_PX = 16;
export const ATLAS_PX = ATLAS_TILES * TILE_PX;

export interface TileUV {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export function getTileUV(tileIndex: number): TileUV {
  const col = tileIndex % ATLAS_TILES;
  const row = Math.floor(tileIndex / ATLAS_TILES);
  const pad = 0.0018;
  const step = 1 / ATLAS_TILES;
  const u0 = col * step + pad;
  const u1 = (col + 1) * step - pad;
  const v1 = 1 - row * step - pad;
  const v0 = 1 - (row + 1) * step + pad;
  return { u0, v0, u1, v1 };
}

function rgb(r: number, g: number, b: number, a = 1): string {
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function tileOrigin(index: number): [number, number] {
  return [(index % ATLAS_TILES) * TILE_PX, Math.floor(index / ATLAS_TILES) * TILE_PX];
}

function drawNoisePixels(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  base: [number, number, number],
  variance: number,
  seed: number,
  alpha = 1
): void {
  const rng = createRng(seed);
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const d = (rng() - 0.5) * 2 * variance;
      ctx.fillStyle = rgb(
        clamp(base[0] + d, 0, 255),
        clamp(base[1] + d, 0, 255),
        clamp(base[2] + d, 0, 255),
        alpha
      );
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

function drawStoneWithOre(
  ctx: CanvasRenderingContext2D,
  tileIdx: number,
  oreColor: string,
  oreHighlight: string,
  seed: number
): void {
  const [ox, oy] = tileOrigin(tileIdx);
  drawNoisePixels(ctx, ox, oy, [132, 136, 140], 18, seed);
  const clusters = [
    [2, 3], [3, 4], [10, 2], [11, 3], [12, 3],
    [5, 9], [6, 9], [6, 10], [11, 11], [12, 12], [2, 12], [3, 12],
  ];
  for (let i = 0; i < clusters.length; i++) {
    const [cx, cy] = clusters[i];
    ctx.fillStyle = i % 3 === 0 ? oreHighlight : oreColor;
    ctx.fillRect(ox + cx, oy + cy, 2, 2);
  }
}

function drawWoolTile(
  ctx: CanvasRenderingContext2D,
  tileIdx: number,
  base: [number, number, number],
  seed: number
): void {
  const [ox, oy] = tileOrigin(tileIdx);
  drawNoisePixels(ctx, ox, oy, base, 18, seed);
  const rng = createRng(seed + 11);
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rng() * 14) + 1;
    const y = Math.floor(rng() * 14) + 1;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(ox + x, oy + y, 2, 1);
  }
}

function drawLogEnd(
  ctx: CanvasRenderingContext2D,
  tileIdx: number,
  bark: [number, number, number],
  heart: [number, number, number],
  seed: number
): void {
  const [ox, oy] = tileOrigin(tileIdx);
  const rng = createRng(seed);
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const edge = x === 0 || y === 0 || x === 15 || y === 15;
      const dist = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      if (edge) {
        const d = (rng() - 0.5) * 14;
        ctx.fillStyle = rgb(clamp(bark[0] + d, 0, 255), clamp(bark[1] + d, 0, 255), clamp(bark[2] + d, 0, 255));
      } else {
        const ring = Math.floor(dist) % 2 === 0 ? 12 : -10;
        const d = (rng() - 0.5) * 10 + ring;
        ctx.fillStyle = rgb(clamp(heart[0] + d, 0, 255), clamp(heart[1] + d * 0.9, 0, 255), clamp(heart[2] + d * 0.7, 0, 255));
      }
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

function drawLeaves(
  ctx: CanvasRenderingContext2D,
  tileIdx: number,
  base: [number, number, number],
  seed: number
): void {
  const [ox, oy] = tileOrigin(tileIdx);
  const rng = createRng(seed);
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const r = rng();
      if (r < 0.14) {
        ctx.clearRect(ox + x, oy + y, 1, 1);
      } else {
        const light = r > 0.72 ? 26 : r < 0.35 ? -22 : 0;
        ctx.fillStyle = rgb(
          clamp(base[0] + light * 0.8, 0, 255),
          clamp(base[1] + light, 0, 255),
          clamp(base[2] + light * 0.6, 0, 255)
        );
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }
}

export interface GeneratedAtlas {
  canvas: HTMLCanvasElement;
  waterCanvas: HTMLCanvasElement;
  icons: Record<number, string>;
}

export function buildTextureAtlas(): GeneratedAtlas {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_PX;
  canvas.height = ATLAS_PX;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Tile 0: Grass Top
  {
    const [ox, oy] = tileOrigin(0);
    const rng = createRng(101);
    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        const n = rng();
        ctx.fillStyle = rgb(
          n > 0.72 ? 104 : n < 0.2 ? 68 : 86,
          n > 0.72 ? 186 : n < 0.2 ? 142 : 168,
          n > 0.72 ? 60 : n < 0.2 ? 40 : 48
        );
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // Tile 1: Grass Side
  {
    const [ox, oy] = tileOrigin(1);
    drawNoisePixels(ctx, ox, oy, [132, 92, 61], 18, 202);
    const rng = createRng(203);
    for (let x = 0; x < TILE_PX; x++) {
      const overhang = 3 + Math.floor(rng() * 3);
      for (let y = 0; y < overhang; y++) {
        const shade = y === overhang - 1 ? -18 : (rng() - 0.5) * 20;
        ctx.fillStyle = rgb(clamp(88 + shade, 0, 255), clamp(172 + shade, 0, 255), clamp(50 + shade * 0.5, 0, 255));
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
      ctx.fillStyle = 'rgba(42,26,14,0.35)';
      ctx.fillRect(ox + x, oy + overhang, 1, 1);
    }
  }

  // Tile 2: Dirt
  {
    const [ox, oy] = tileOrigin(2);
    drawNoisePixels(ctx, ox, oy, [130, 91, 60], 20, 303);
    const rng = createRng(304);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(84,56,34,0.45)' : 'rgba(165,123,82,0.45)';
      ctx.fillRect(ox + Math.floor(rng() * 15), oy + Math.floor(rng() * 15), 2, 1);
    }
  }

  // Tile 3: Stone
  {
    const [ox, oy] = tileOrigin(3);
    drawNoisePixels(ctx, ox, oy, [136, 140, 144], 18, 404);
    for (const [cx, cy, len] of [[2, 3, 5], [9, 5, 4], [1, 9, 6], [8, 12, 5], [4, 14, 4]]) {
      ctx.fillStyle = 'rgba(88,92,98,0.55)';
      ctx.fillRect(ox + cx, oy + cy, len, 1);
      ctx.fillStyle = 'rgba(176,180,186,0.4)';
      ctx.fillRect(ox + cx, oy + cy + 1, Math.max(1, len - 1), 1);
    }
  }

  // Tile 4: Oak Bark, Tile 5: Oak End
  {
    const [ox, oy] = tileOrigin(4);
    const rng = createRng(505);
    for (let x = 0; x < TILE_PX; x++) {
      const ridge = x % 4 === 0 ? -18 : x % 2 === 0 ? 8 : 0;
      for (let y = 0; y < TILE_PX; y++) {
        const d = (rng() - 0.5) * 18 + ridge;
        ctx.fillStyle = rgb(clamp(112 + d, 0, 255), clamp(78 + d * 0.75, 0, 255), clamp(47 + d * 0.5, 0, 255));
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }
  drawLogEnd(ctx, 5, [95, 65, 38], [186, 145, 92], 606);

  // Tile 6: Sand
  {
    const [ox, oy] = tileOrigin(6);
    drawNoisePixels(ctx, ox, oy, [224, 210, 152], 14, 707);
    const rng = createRng(708);
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = rng() > 0.45 ? 'rgba(245,236,195,0.65)' : 'rgba(190,170,112,0.55)';
      ctx.fillRect(ox + Math.floor(rng() * 16), oy + Math.floor(rng() * 16), 1, 1);
    }
  }

  // Tile 7: Water
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = TILE_PX * 2;
  waterCanvas.height = TILE_PX * 2;
  const wctx = waterCanvas.getContext('2d')!;
  {
    const rng = createRng(808);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const wave = Math.sin((x + y * 0.6) * 0.45) * 16 + Math.cos((y - x * 0.4) * 0.5) * 12;
        const n = (rng() - 0.5) * 12;
        wctx.fillStyle = rgb(
          clamp(40 + wave * 0.5 + n, 24, 140),
          clamp(138 + wave * 0.9 + n, 96, 220),
          clamp(228 + wave * 0.5 + n, 185, 255),
          0.76
        );
        wctx.fillRect(x, y, 1, 1);
      }
    }
    wctx.fillStyle = 'rgba(220,244,255,0.55)';
    wctx.fillRect(3, 5, 5, 1);
    wctx.fillRect(18, 12, 6, 1);
    const [ox, oy] = tileOrigin(7);
    ctx.drawImage(waterCanvas, 0, 0, TILE_PX, TILE_PX, ox, oy, TILE_PX, TILE_PX);
  }

  // Tile 8: Oak Leaves
  drawLeaves(ctx, 8, [56, 138, 40], 909);

  // Tile 9: Oak Planks
  {
    const [ox, oy] = tileOrigin(9);
    drawNoisePixels(ctx, ox, oy, [186, 144, 86], 13, 1010);
    for (const sy of [0, 4, 8, 12]) {
      ctx.fillStyle = 'rgba(104,74,38,0.68)';
      ctx.fillRect(ox, oy + sy, TILE_PX, 1);
      ctx.fillStyle = 'rgba(218,178,118,0.45)';
      ctx.fillRect(ox, oy + sy + 1, TILE_PX, 1);
    }
    ctx.fillStyle = 'rgba(104,74,38,0.6)';
    ctx.fillRect(ox + 7, oy + 0, 1, 4);
    ctx.fillRect(ox + 13, oy + 4, 1, 4);
    ctx.fillRect(ox + 3, oy + 8, 1, 4);
    ctx.fillRect(ox + 10, oy + 12, 1, 4);
  }

  // Tile 10: Cobblestone
  {
    const [ox, oy] = tileOrigin(10);
    ctx.fillStyle = rgb(88, 92, 95);
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    const rng = createRng(1111);
    for (const [sx, sy, sw, sh, base] of [
      [1, 1, 6, 4, 136], [8, 1, 7, 5, 118], [1, 6, 4, 5, 124],
      [6, 7, 5, 4, 144], [12, 7, 3, 4, 122], [1, 12, 6, 3, 132], [8, 12, 7, 3, 116],
    ]) {
      for (let y = sy; y < sy + sh; y++) {
        for (let x = sx; x < sx + sw; x++) {
          const d = (rng() - 0.5) * 16 + (y === sy ? 12 : 0) + (y === sy + sh - 1 ? -12 : 0);
          ctx.fillStyle = rgb(clamp(base + d, 60, 200), clamp(base + d, 60, 200), clamp(base + d + 2, 60, 205));
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
    }
  }

  // Tile 11: Glass
  {
    const [ox, oy] = tileOrigin(11);
    ctx.fillStyle = 'rgba(182, 232, 255, 0.24)';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.strokeStyle = 'rgba(218, 245, 255, 0.92)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 1, oy + 1, TILE_PX - 2, TILE_PX - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(ox + 3, oy + 3, 2, 1);
    ctx.fillRect(ox + 3, oy + 4, 1, 2);
    ctx.fillRect(ox + 10, oy + 10, 2, 1);
  }

  // Tile 12: Bricks
  {
    const [ox, oy] = tileOrigin(12);
    ctx.fillStyle = rgb(206, 200, 190);
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    const rng = createRng(1313);
    for (const row of [{ y: 0, h: 3, off: 0 }, { y: 4, h: 3, off: 4 }, { y: 8, h: 3, off: 0 }, { y: 12, h: 3, off: 4 }]) {
      for (let x = 0; x < TILE_PX; x++) {
        if ((x + row.off) % 8 === 7) continue;
        for (let dy = 0; dy < row.h; dy++) {
          const d = (rng() - 0.5) * 20;
          ctx.fillStyle = rgb(clamp(168 + d, 110, 210), clamp(78 + d * 0.6, 40, 130), clamp(60 + d * 0.5, 30, 110));
          ctx.fillRect(ox + x, oy + row.y + dy, 1, 1);
        }
      }
    }
  }

  // Tile 13: Glowstone
  {
    const [ox, oy] = tileOrigin(13);
    const rng = createRng(1414);
    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        const edge = x === 0 || y === 0 || x === 15 || y === 15;
        const r = rng();
        ctx.fillStyle = edge || r < 0.2 ? rgb(214, 152, 48) : r > 0.6 ? rgb(255, 240, 155) : rgb(246, 200, 84);
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // Tile 14: Gravel
  {
    const [ox, oy] = tileOrigin(14);
    const rng = createRng(1515);
    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        const r = rng();
        const shade = r > 0.7 ? 168 : r < 0.28 ? 102 : 134;
        const warm = r > 0.5 ? 6 : -3;
        ctx.fillStyle = rgb(shade + warm, shade + warm * 0.3, shade - warm * 0.4);
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // Tile 15: Bedrock
  {
    const [ox, oy] = tileOrigin(15);
    const rng = createRng(1616);
    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        const r = rng();
        const v = r > 0.75 ? 92 : r < 0.3 ? 32 : 58;
        ctx.fillStyle = rgb(v, v, v + 3);
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // Tile 16: Birch Bark, Tile 17: Birch Top
  {
    const [ox, oy] = tileOrigin(16);
    drawNoisePixels(ctx, ox, oy, [224, 220, 210], 14, 1717);
    ctx.fillStyle = 'rgba(54, 48, 44, 0.85)';
    ctx.fillRect(ox + 2, oy + 3, 5, 1);
    ctx.fillRect(ox + 9, oy + 7, 4, 2);
    ctx.fillRect(ox + 1, oy + 11, 6, 1);
    ctx.fillRect(ox + 8, oy + 13, 5, 1);
  }
  drawLogEnd(ctx, 17, [205, 200, 190], [198, 178, 134], 1718);

  // Tile 18: Spruce Bark, Tile 19: Spruce Top
  {
    const [ox, oy] = tileOrigin(18);
    const rng = createRng(1818);
    for (let x = 0; x < TILE_PX; x++) {
      const ridge = x % 3 === 0 ? -16 : 6;
      for (let y = 0; y < TILE_PX; y++) {
        const d = (rng() - 0.5) * 14 + ridge;
        ctx.fillStyle = rgb(clamp(74 + d, 25, 120), clamp(48 + d * 0.8, 18, 90), clamp(28 + d * 0.6, 10, 65));
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }
  drawLogEnd(ctx, 19, [62, 40, 24], [140, 104, 62], 1819);

  // Tile 20: Birch Leaves, Tile 21: Spruce Leaves
  drawLeaves(ctx, 20, [118, 170, 62], 2020);
  drawLeaves(ctx, 21, [38, 90, 56], 2121);

  // Tile 22: Sandstone Side, Tile 23: Sandstone Top
  {
    const [ox, oy] = tileOrigin(22);
    drawNoisePixels(ctx, ox, oy, [216, 198, 142], 12, 2222);
    ctx.fillStyle = 'rgba(168, 144, 88, 0.5)';
    ctx.fillRect(ox, oy + 4, TILE_PX, 1);
    ctx.fillRect(ox, oy + 9, TILE_PX, 1);
    ctx.fillRect(ox, oy + 13, TILE_PX, 1);
  }
  {
    const [ox, oy] = tileOrigin(23);
    drawNoisePixels(ctx, ox, oy, [224, 208, 154], 12, 2323);
  }

  // Tile 24: Obsidian
  {
    const [ox, oy] = tileOrigin(24);
    drawNoisePixels(ctx, ox, oy, [30, 20, 46], 14, 2424);
    ctx.fillStyle = 'rgba(104, 62, 168, 0.45)';
    ctx.fillRect(ox + 2, oy + 2, 3, 2);
    ctx.fillRect(ox + 9, oy + 6, 4, 2);
    ctx.fillRect(ox + 4, oy + 11, 3, 2);
  }

  // Ores (Tiles 25..28)
  drawStoneWithOre(ctx, 25, '#35c7e8', '#99f7ff', 2525); // Diamond
  drawStoneWithOre(ctx, 26, '#d99e26', '#ffe470', 2626); // Gold
  drawStoneWithOre(ctx, 27, '#ba8766', '#e8bfa0', 2727); // Iron
  drawStoneWithOre(ctx, 28, '#282a2e', '#45484f', 2828); // Coal

  // Tile 29: Snow
  {
    const [ox, oy] = tileOrigin(29);
    drawNoisePixels(ctx, ox, oy, [238, 244, 250], 10, 2929);
  }

  // Tile 30: Ice
  {
    const [ox, oy] = tileOrigin(30);
    drawNoisePixels(ctx, ox, oy, [142, 206, 248], 14, 3030, 0.84);
    ctx.fillStyle = 'rgba(235, 250, 255, 0.72)';
    ctx.fillRect(ox + 2, oy + 2, 4, 1);
    ctx.fillRect(ox + 3, oy + 3, 3, 1);
    ctx.fillRect(ox + 9, oy + 9, 4, 1);
  }

  // Tile 31: Clay
  {
    const [ox, oy] = tileOrigin(31);
    drawNoisePixels(ctx, ox, oy, [154, 162, 178], 14, 3131);
  }

  // Wools (Tiles 32..37)
  drawWoolTile(ctx, 32, [236, 236, 236], 3232);
  drawWoolTile(ctx, 33, [196, 56, 50], 3333);
  drawWoolTile(ctx, 34, [52, 98, 196], 3434);
  drawWoolTile(ctx, 35, [72, 152, 54], 3535);
  drawWoolTile(ctx, 36, [232, 202, 58], 3636);
  drawWoolTile(ctx, 37, [136, 68, 182], 3737);

  // Tile 38: Red Flower (Poppy)
  {
    const [ox, oy] = tileOrigin(38);
    ctx.clearRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#388e3c';
    ctx.fillRect(ox + 7, oy + 8, 2, 8);
    ctx.fillRect(ox + 5, oy + 11, 2, 2);
    ctx.fillRect(ox + 9, oy + 12, 2, 2);
    ctx.fillStyle = '#e53935';
    ctx.fillRect(ox + 5, oy + 3, 6, 5);
    ctx.fillRect(ox + 6, oy + 2, 4, 7);
    ctx.fillStyle = '#3b1515';
    ctx.fillRect(ox + 7, oy + 4, 2, 2);
  }

  // Tile 39: Yellow Flower (Dandelion)
  {
    const [ox, oy] = tileOrigin(39);
    ctx.clearRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#43a047';
    ctx.fillRect(ox + 7, oy + 8, 2, 8);
    ctx.fillRect(ox + 5, oy + 12, 2, 2);
    ctx.fillStyle = '#fdd835';
    ctx.fillRect(ox + 5, oy + 4, 6, 4);
    ctx.fillRect(ox + 6, oy + 3, 4, 6);
    ctx.fillStyle = '#fff59d';
    ctx.fillRect(ox + 7, oy + 4, 2, 2);
  }

  // Tile 40: Torch
  {
    const [ox, oy] = tileOrigin(40);
    ctx.clearRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = '#7c532d';
    ctx.fillRect(ox + 7, oy + 6, 2, 10);
    ctx.fillStyle = '#ff9800';
    ctx.fillRect(ox + 6, oy + 3, 4, 4);
    ctx.fillStyle = '#fff176';
    ctx.fillRect(ox + 7, oy + 2, 2, 3);
  }

  // Tile 41: Crafting Table Top, Tile 42: Crafting Table Side
  {
    const [ox, oy] = tileOrigin(41);
    drawNoisePixels(ctx, ox, oy, [172, 118, 66], 12, 4141);
    ctx.strokeStyle = '#5d391c';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 1.5, oy + 1.5, 13, 13);
    ctx.fillStyle = '#4f3016';
    ctx.fillRect(ox + 5, oy + 1, 1, 14);
    ctx.fillRect(ox + 10, oy + 1, 1, 14);
    ctx.fillRect(ox + 1, oy + 5, 14, 1);
    ctx.fillRect(ox + 1, oy + 10, 14, 1);
  }
  {
    const [ox, oy] = tileOrigin(42);
    drawNoisePixels(ctx, ox, oy, [156, 104, 58], 12, 4242);
    ctx.fillStyle = '#593518';
    ctx.fillRect(ox, oy, TILE_PX, 2);
    ctx.fillRect(ox, oy + 14, TILE_PX, 2);
    // Saw & hammer silhouettes
    ctx.fillStyle = '#cbd5df';
    ctx.fillRect(ox + 3, oy + 5, 4, 5);
    ctx.fillStyle = '#423020';
    ctx.fillRect(ox + 10, oy + 5, 3, 7);
    ctx.fillRect(ox + 9, oy + 4, 5, 2);
  }

  // Tile 43: Furnace Front, Tile 44: Furnace Top/Side
  {
    const [ox, oy] = tileOrigin(43);
    drawNoisePixels(ctx, ox, oy, [120, 124, 128], 16, 4343);
    ctx.fillStyle = '#2c2f33';
    ctx.fillRect(ox + 3, oy + 8, 10, 6);
    ctx.fillRect(ox + 4, oy + 3, 8, 3);
    ctx.fillStyle = '#ff8c2b';
    ctx.fillRect(ox + 5, oy + 10, 6, 3);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(ox + 6, oy + 11, 4, 2);
  }
  {
    const [ox, oy] = tileOrigin(44);
    drawNoisePixels(ctx, ox, oy, [128, 132, 136], 16, 4444);
    ctx.strokeStyle = '#5e6268';
    ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
  }

  // Tile 45: Chest Front, Tile 46: Chest Top
  {
    const [ox, oy] = tileOrigin(45);
    drawNoisePixels(ctx, ox, oy, [168, 114, 48], 14, 4545);
    ctx.strokeStyle = '#4d3012';
    ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
    ctx.fillStyle = '#4d3012';
    ctx.fillRect(ox, oy + 6, TILE_PX, 1);
    ctx.fillStyle = '#e6c84f';
    ctx.fillRect(ox + 6, oy + 5, 4, 4);
  }
  {
    const [ox, oy] = tileOrigin(46);
    drawNoisePixels(ctx, ox, oy, [168, 114, 48], 14, 4646);
    ctx.strokeStyle = '#4d3012';
    ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
  }

  // Generate crisp icons for EVERY block & EVERY non-block item
  const icons: Record<number, string> = {};
  for (const def of Object.values(BLOCK_DEFS)) {
    if (!def.inInventory) continue;
    if (def.crossMesh || def.isTorch) {
      icons[def.id] = renderFlatTileIcon(canvas, def.texTop);
    } else {
      icons[def.id] = renderIsometricIcon(
        canvas,
        def.texTop,
        def.texSide,
        def.id === BlockId.Water || def.id === BlockId.Ice,
        def.id === BlockId.Glass
      );
    }
  }
  for (const item of Object.values(ITEM_DEFS)) {
    if (item.isBlock) continue;
    icons[item.id] = renderItemSpriteIcon(item.id, item.tint || '#ccc');
  }

  return { canvas, waterCanvas, icons };
}

function renderFlatTileIcon(atlas: HTMLCanvasElement, tileIdx: number): string {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const [tx, ty] = tileOrigin(tileIdx);
  ctx.drawImage(atlas, tx, ty, TILE_PX, TILE_PX, 4, 4, 40, 40);
  return c.toDataURL('image/png');
}

function renderIsometricIcon(
  atlas: HTMLCanvasElement,
  topTile: number,
  sideTile: number,
  isWaterOrIce: boolean,
  isGlass: boolean
): string {
  const size = 48;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const [tx, ty] = tileOrigin(topTile);
  const [sx, sy] = tileOrigin(sideTile);

  const topBuf = document.createElement('canvas');
  topBuf.width = TILE_PX;
  topBuf.height = TILE_PX;
  topBuf.getContext('2d')!.drawImage(atlas, tx, ty, TILE_PX, TILE_PX, 0, 0, TILE_PX, TILE_PX);

  const sideBuf = document.createElement('canvas');
  sideBuf.width = TILE_PX;
  sideBuf.height = TILE_PX;
  sideBuf.getContext('2d')!.drawImage(atlas, sx, sy, TILE_PX, TILE_PX, 0, 0, TILE_PX, TILE_PX);

  if (isWaterOrIce) ctx.globalAlpha = 0.86;
  else if (isGlass) ctx.globalAlpha = 0.9;

  const w = 17;
  const h = 9.5;
  const d = 19;
  const cx = size / 2;
  const cy = size / 2 - 9;

  ctx.save();
  ctx.setTransform(w / TILE_PX, h / TILE_PX, -w / TILE_PX, h / TILE_PX, cx, cy);
  ctx.drawImage(topBuf, 0, 0);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 0, TILE_PX, TILE_PX);
  ctx.restore();

  ctx.save();
  ctx.setTransform(w / TILE_PX, h / TILE_PX, 0, d / TILE_PX, cx - w, cy + h);
  ctx.drawImage(sideBuf, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, 0, TILE_PX, TILE_PX);
  ctx.restore();

  ctx.save();
  ctx.setTransform(w / TILE_PX, -h / TILE_PX, 0, d / TILE_PX, cx, cy + 2 * h);
  ctx.drawImage(sideBuf, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, 0, TILE_PX, TILE_PX);
  ctx.restore();

  return c.toDataURL('image/png');
}

function renderItemSpriteIcon(id: number, tint: string): string {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const p = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x * 3, y * 3, w * 3, h * 3);
  };

  if (id === ItemId.Stick) {
    p(4, 11, 2, 2, '#6b4724'); p(6, 9, 2, 2, '#8c5e31');
    p(8, 7, 2, 2, '#a6723c'); p(10, 5, 2, 2, '#8c5e31'); p(11, 3, 2, 2, '#6b4724');
  } else if (id === ItemId.Coal) {
    p(4, 5, 8, 7, '#222428'); p(5, 4, 6, 9, '#34373e'); p(6, 6, 2, 2, '#5a5f6b');
  } else if (id === ItemId.IronIngot || id === ItemId.GoldIngot) {
    p(3, 7, 10, 5, '#424242'); p(4, 6, 8, 5, tint); p(5, 5, 6, 2, '#fff5cc');
  } else if (id === ItemId.Diamond) {
    p(5, 3, 6, 10, '#1aa5bf'); p(4, 5, 8, 6, tint); p(6, 5, 3, 3, '#c7fcff');
  } else if (id === ItemId.Apple) {
    p(7, 2, 2, 3, '#5c3b1e'); p(9, 2, 2, 2, '#4caf50');
    p(4, 5, 8, 8, '#c62828'); p(5, 4, 6, 10, '#e53935'); p(5, 6, 2, 2, '#ff8a80');
  } else if (id === ItemId.Bread) {
    p(2, 7, 12, 5, '#8c5d27'); p(3, 5, 10, 6, '#d99c4a'); p(5, 6, 2, 2, '#f2ca85'); p(9, 6, 2, 2, '#f2ca85');
  } else if (id === ItemId.RawMeat || id === ItemId.CookedMeat) {
    const outer = id === ItemId.RawMeat ? '#a83c3c' : '#5e301c';
    const inner = id === ItemId.RawMeat ? '#e07a78' : '#8f4d2d';
    p(3, 5, 10, 7, outer); p(4, 4, 8, 9, outer); p(5, 6, 6, 5, inner); p(6, 7, 2, 2, '#ffe8e0');
  } else if (id === ItemId.Bucket || id === ItemId.WaterBucket) {
    p(4, 5, 8, 8, '#8c96a2'); p(5, 6, 6, 6, '#cfd6de'); p(5, 4, 6, 2, '#5a636e');
    if (id === ItemId.WaterBucket) p(5, 6, 6, 3, '#2b93f5');
  } else if (id >= ItemId.WoodSword && id <= ItemId.DiamondSword) {
    p(3, 11, 2, 2, '#5d3a1a'); p(4, 10, 2, 2, '#7d5027'); // hilt
    p(5, 8, 3, 2, '#3d2814'); p(7, 9, 2, 3, '#3d2814'); // guard
    p(7, 6, 2, 3, tint); p(9, 4, 2, 3, tint); p(11, 2, 2, 3, tint); p(12, 1, 2, 2, '#ffffff');
  } else if (id >= ItemId.WoodPickaxe && id <= ItemId.DiamondPickaxe) {
    p(3, 11, 2, 2, '#6b4724'); p(5, 9, 2, 2, '#8c5e31'); p(7, 7, 2, 2, '#8c5e31'); p(9, 5, 2, 2, '#8c5e31');
    p(4, 3, 8, 2, tint); p(10, 4, 2, 7, tint); p(3, 4, 2, 2, tint);
  } else if (id >= ItemId.WoodAxe && id <= ItemId.DiamondAxe) {
    p(3, 11, 2, 2, '#6b4724'); p(5, 9, 2, 2, '#8c5e31'); p(7, 7, 2, 2, '#8c5e31'); p(9, 5, 2, 2, '#8c5e31');
    p(7, 2, 5, 5, tint); p(6, 3, 2, 3, tint); p(9, 6, 3, 2, tint);
  } else if (id >= ItemId.WoodShovel && id <= ItemId.DiamondShovel) {
    p(3, 11, 2, 2, '#6b4724'); p(5, 9, 2, 2, '#8c5e31'); p(7, 7, 2, 2, '#8c5e31');
    p(9, 2, 4, 5, tint); p(10, 1, 3, 4, tint); p(8, 4, 3, 3, tint);
  }

  return c.toDataURL('image/png');
}
