import * as THREE from 'three';
import { BLOCK_DEFS, BlockId, isBlockFluid, isBlockOpaque, isBlockSolid } from './blocks';
import { WORLD_SIZE_DIMS, WorldSizeKey } from './config';
import { createRng, fbm2D } from './noise';
import { getTileUV } from './textures';

export const WORLD_HEIGHT = 44;
export const CHUNK_SIZE = 16;
export const SEA_LEVEL = 14;

interface FaceDef {
  dir: [number, number, number];
  corners: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number]
  ];
  uvs: [[number, number], [number, number], [number, number], [number, number]];
  shade: number;
  slot: 'top' | 'bottom' | 'side';
}

const FACES: FaceDef[] = [
  {
    dir: [0, 1, 0],
    corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 1.0,
    slot: 'top',
  },
  {
    dir: [0, -1, 0],
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.52,
    slot: 'bottom',
  },
  {
    dir: [1, 0, 0],
    corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.84,
    slot: 'side',
  },
  {
    dir: [-1, 0, 0],
    corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.72,
    slot: 'side',
  },
  {
    dir: [0, 0, 1],
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.88,
    slot: 'side',
  },
  {
    dir: [0, 0, -1],
    corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.68,
    slot: 'side',
  },
];

const AO_CURVE = [1.0, 0.8, 0.64, 0.48];

export interface LightSourcePos {
  x: number;
  y: number;
  z: number;
  isTorch: boolean;
}

export class ChunkMeshGroup {
  public readonly cx: number;
  public readonly cz: number;
  public readonly group: THREE.Group;
  public opaqueMesh: THREE.Mesh | null = null;
  public cutoutMesh: THREE.Mesh | null = null;
  public waterMesh: THREE.Mesh | null = null;
  public glassMesh: THREE.Mesh | null = null;
  public dirty = true;

  constructor(cx: number, cz: number) {
    this.cx = cx;
    this.cz = cz;
    this.group = new THREE.Group();
    this.group.matrixAutoUpdate = false;
  }

  public dispose(): void {
    for (const m of [this.opaqueMesh, this.cutoutMesh, this.waterMesh, this.glassMesh]) {
      if (m) {
        m.geometry.dispose();
        this.group.remove(m);
      }
    }
    this.opaqueMesh = null;
    this.cutoutMesh = null;
    this.waterMesh = null;
    this.glassMesh = null;
  }
}

export class VoxelWorld {
  public seed = 1337;
  public width = 80;
  public depth = 80;
  public chunksX = 5;
  public chunksZ = 5;
  public worldSize: WorldSizeKey = 'medium';
  public shadowsEnabled = true;

  private data: Uint8Array;
  public diffs: Map<string, BlockId> = new Map();
  public lightSources: Map<string, LightSourcePos> = new Map();
  public chunks: ChunkMeshGroup[] = [];
  public readonly root = new THREE.Group();

  private readonly opaqueMat: THREE.MeshLambertMaterial;
  private readonly cutoutMat: THREE.MeshLambertMaterial;
  private readonly waterMat: THREE.MeshLambertMaterial;
  private readonly glassMat: THREE.MeshLambertMaterial;

  constructor(
    opaqueMat: THREE.MeshLambertMaterial,
    cutoutMat: THREE.MeshLambertMaterial,
    waterMat: THREE.MeshLambertMaterial,
    glassMat: THREE.MeshLambertMaterial,
    worldSize: WorldSizeKey = 'medium'
  ) {
    this.opaqueMat = opaqueMat;
    this.cutoutMat = cutoutMat;
    this.waterMat = waterMat;
    this.glassMat = glassMat;
    this.data = new Uint8Array(0);
    this.resize(worldSize);
  }

  public resize(worldSize: WorldSizeKey): void {
    this.worldSize = worldSize;
    const dim = WORLD_SIZE_DIMS[worldSize] ?? 80;
    this.width = dim;
    this.depth = dim;
    this.chunksX = Math.ceil(dim / CHUNK_SIZE);
    this.chunksZ = Math.ceil(dim / CHUNK_SIZE);

    for (const c of this.chunks) {
      c.dispose();
      this.root.remove(c.group);
    }
    this.chunks = [];
    this.lightSources.clear();
    this.data = new Uint8Array(this.width * WORLD_HEIGHT * this.depth);

    for (let cz = 0; cz < this.chunksZ; cz++) {
      for (let cx = 0; cx < this.chunksX; cx++) {
        const chunk = new ChunkMeshGroup(cx, cz);
        this.chunks.push(chunk);
        this.root.add(chunk.group);
      }
    }
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.shadowsEnabled = enabled;
    for (const c of this.chunks) {
      if (c.opaqueMesh) {
        c.opaqueMesh.castShadow = enabled;
        c.opaqueMesh.receiveShadow = enabled;
      }
    }
  }

  private idx(x: number, y: number, z: number): number {
    return (y * this.depth + z) * this.width + x;
  }

  public inBounds(x: number, y: number, z: number): boolean {
    return x >= 0 && x < this.width && y >= 0 && y < WORLD_HEIGHT && z >= 0 && z < this.depth;
  }

  public getBlock(x: number, y: number, z: number): BlockId {
    if (y < 0) return BlockId.Bedrock;
    if (y >= WORLD_HEIGHT) return BlockId.Air;
    if (x < 0 || x >= this.width || z < 0 || z >= this.depth) return BlockId.Air;
    return this.data[this.idx(x, y, z)] as BlockId;
  }

  private trackLight(x: number, y: number, z: number, id: BlockId): void {
    const key = `${x},${y},${z}`;
    if (id === BlockId.Torch || id === BlockId.Glowstone) {
      this.lightSources.set(key, {
        x: x + 0.5,
        y: y + (id === BlockId.Torch ? 0.72 : 0.5),
        z: z + 0.5,
        isTorch: id === BlockId.Torch,
      });
    } else {
      this.lightSources.delete(key);
    }
  }

  public getLightSourcesNear(
    px: number,
    py: number,
    pz: number,
    maxCount: number
  ): LightSourcePos[] {
    if (this.lightSources.size === 0) return [];
    const arr: Array<{ dist: number; src: LightSourcePos }> = [];
    this.lightSources.forEach((src) => {
      const d = Math.hypot(src.x - px, src.y - py, src.z - pz);
      if (d <= 22) arr.push({ dist: d, src });
    });
    arr.sort((a, b) => a.dist - b.dist);
    return arr.slice(0, maxCount).map((a) => a.src);
  }

  public setBlock(x: number, y: number, z: number, id: BlockId, recordDiff = true): boolean {
    if (!this.inBounds(x, y, z)) return false;
    if (y === 0 && id !== BlockId.Bedrock) return false;
    const i = this.idx(x, y, z);
    if (this.data[i] === id) return false;
    this.data[i] = id;
    this.trackLight(x, y, z, id);

    if (recordDiff) {
      this.diffs.set(`${x},${y},${z}`, id);
    }

    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    this.markChunkDirty(cx, cz);
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    if (lx === 0) this.markChunkDirty(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) this.markChunkDirty(cx + 1, cz);
    if (lz === 0) this.markChunkDirty(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markChunkDirty(cx, cz + 1);
    return true;
  }

  private markChunkDirty(cx: number, cz: number): void {
    if (cx < 0 || cx >= this.chunksX || cz < 0 || cz >= this.chunksZ) return;
    this.chunks[cz * this.chunksX + cx].dirty = true;
  }

  public generate(
    seed: number,
    worldSize: WorldSizeKey = this.worldSize,
    savedDiffs?: Record<string, number>
  ): void {
    if (worldSize !== this.worldSize || this.data.length === 0) {
      this.resize(worldSize);
    }

    this.seed = seed;
    this.data.fill(BlockId.Air);
    this.diffs.clear();
    this.lightSources.clear();

    const W = this.width;
    const D = this.depth;
    const spawnX = Math.floor(W * 0.5);
    const spawnZ = Math.floor(D * 0.5);

    const heightMap = new Int32Array(W * D);
    const biomeMap = new Uint8Array(W * D); // 0=meadow, 1=birch, 2=snowy, 3=beach/desert

    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const base = fbm2D(x * 0.024, z * 0.024, seed, 4);
        const detail = fbm2D(x * 0.075, z * 0.075, seed + 501, 2);
        const ridge = Math.abs(fbm2D(x * 0.032, z * 0.032, seed + 911, 2) - 0.5) * 2;
        const hillBoost = ridge < 0.18 ? (0.18 - ridge) * 18 : 0;

        const dx = (x - spawnX) / (W * 0.5);
        const dz = (z - spawnZ) / (D * 0.5);
        const radial = Math.hypot(dx, dz);
        const edgeFalloff = radial > 0.78 ? (radial - 0.78) * 14 : 0;

        let h = Math.round(9 + base * 15 + detail * 4 + hillBoost - edgeFalloff);
        const sd = Math.hypot(x - spawnX, z - spawnZ);
        if (sd < 9) {
          const blend = 1 - sd / 9;
          h = Math.round(h * (1 - blend * 0.65) + 17 * (blend * 0.65));
        }

        h = Math.max(4, Math.min(WORLD_HEIGHT - 10, h));
        heightMap[z * W + x] = h;

        const temp = fbm2D(x * 0.018, z * 0.018, seed + 3331, 2);
        const isSnowBiome = (temp < 0.36 && h >= SEA_LEVEL + 2) || h >= 24;
        const isBirchBiome = temp > 0.6 && h > SEA_LEVEL + 1 && !isSnowBiome;
        const isBeach = h <= SEA_LEVEL + 1;
        biomeMap[z * W + x] = isBeach ? 3 : isSnowBiome ? 2 : isBirchBiome ? 1 : 0;

        for (let y = 0; y <= h; y++) {
          let b: BlockId;
          if (y === 0) {
            b = BlockId.Bedrock;
          } else if (y === h) {
            if (isBeach) b = BlockId.Sand;
            else if (isSnowBiome) b = BlockId.Snow;
            else if (h >= 27) b = BlockId.Stone;
            else b = BlockId.Grass;
          } else if (y >= h - 3) {
            if (isBeach) {
              b = y <= h - 2 ? BlockId.Sandstone : BlockId.Sand;
            } else {
              b = BlockId.Dirt;
            }
          } else {
            b = BlockId.Stone;
          }
          this.data[this.idx(x, y, z)] = b;
        }

        // Fill lakes/oceans with water, clay & gravel beds, or thin ice in snowy areas
        if (h < SEA_LEVEL) {
          const bedRoll = fbm2D(x * 0.14, z * 0.14, seed + 222, 2);
          if (bedRoll > 0.64) {
            this.data[this.idx(x, h, z)] = BlockId.Clay;
          } else if (bedRoll > 0.44) {
            this.data[this.idx(x, h, z)] = BlockId.Gravel;
          }
          for (let y = h + 1; y <= SEA_LEVEL; y++) {
            const freeze = y === SEA_LEVEL && temp < 0.29 && Math.hypot(x - spawnX, z - spawnZ) > 10;
            this.data[this.idx(x, y, z)] = freeze ? BlockId.Ice : BlockId.Water;
          }
        }
      }
    }

    // Underground ore veins & deep obsidian patches
    const rng = createRng(seed + 7777);
    const oreCount = Math.floor((W * D) / 9);
    for (let i = 0; i < oreCount; i++) {
      const ox = 2 + Math.floor(rng() * (W - 4));
      const oz = 2 + Math.floor(rng() * (D - 4));
      const maxH = heightMap[oz * W + ox] - 4;
      if (maxH < 3) continue;
      const roll = rng();
      let ore: BlockId;
      let oy: number;
      if (roll < 0.36) {
        ore = BlockId.CoalOre;
        oy = 2 + Math.floor(rng() * Math.max(1, maxH - 2));
      } else if (roll < 0.68) {
        ore = BlockId.IronOre;
        oy = 2 + Math.floor(rng() * Math.max(1, Math.min(maxH, 16) - 2));
      } else if (roll < 0.85) {
        ore = BlockId.GoldOre;
        oy = 2 + Math.floor(rng() * Math.max(1, Math.min(maxH, 11) - 2));
      } else if (roll < 0.94) {
        ore = BlockId.DiamondOre;
        oy = 1 + Math.floor(rng() * Math.max(1, Math.min(maxH, 7) - 1));
      } else {
        ore = BlockId.Obsidian;
        oy = 1 + Math.floor(rng() * 3);
      }

      const veinLen = ore === BlockId.DiamondOre ? 2 : 3;
      for (let v = 0; v < veinLen; v++) {
        const vx = ox + Math.floor((rng() - 0.5) * 2);
        const vy = Math.max(1, Math.min(maxH, oy + Math.floor((rng() - 0.5) * 2)));
        const vz = oz + Math.floor((rng() - 0.5) * 2);
        if (this.inBounds(vx, vy, vz) && this.data[this.idx(vx, vy, vz)] === BlockId.Stone) {
          this.data[this.idx(vx, vy, vz)] = ore;
        }
      }
    }

    // Place biome-specific trees (Oak, Birch, Spruce) & flowers
    const treePositions: Array<[number, number]> = [];
    for (let z = 4; z < D - 4; z += 3) {
      for (let x = 4; x < W - 4; x += 3) {
        if (rng() > 0.27) continue;
        if (Math.hypot(x - spawnX, z - spawnZ) < 5.5) continue;

        const tx = x + Math.floor((rng() - 0.5) * 2);
        const tz = z + Math.floor((rng() - 0.5) * 2);
        if (tx < 3 || tx >= W - 3 || tz < 3 || tz >= D - 3) continue;

        const h = heightMap[tz * W + tx];
        const surface = this.getBlock(tx, h, tz);
        if (h <= SEA_LEVEL + 1 || h >= 26) continue;
        if (surface !== BlockId.Grass && surface !== BlockId.Snow) continue;

        let tooClose = false;
        for (const [ox, oz] of treePositions) {
          if (Math.hypot(ox - tx, oz - tz) < 4.5) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        treePositions.push([tx, tz]);
        const biome = biomeMap[tz * W + tx];
        if (biome === 2) {
          this.placeSpruceTree(tx, h + 1, tz, 5 + Math.floor(rng() * 2));
        } else if (biome === 1) {
          this.placeCanopyTree(tx, h + 1, tz, 4 + Math.floor(rng() * 2), BlockId.BirchWood, BlockId.BirchLeaves);
        } else {
          this.placeCanopyTree(tx, h + 1, tz, 4 + Math.floor(rng() * 2), BlockId.Wood, BlockId.Leaves);
        }
      }
    }

    // Scatter poppies and dandelions on lush grass
    for (let z = 3; z < D - 3; z++) {
      for (let x = 3; x < W - 3; x++) {
        if (rng() > 0.032) continue;
        const h = heightMap[z * W + x];
        if (h <= SEA_LEVEL + 1) continue;
        if (this.data[this.idx(x, h, z)] !== BlockId.Grass) continue;
        if (this.data[this.idx(x, h + 1, z)] !== BlockId.Air) continue;
        this.data[this.idx(x, h + 1, z)] = rng() < 0.5 ? BlockId.RedFlower : BlockId.YellowFlower;
      }
    }

    // Apply saved player diffs
    if (savedDiffs) {
      for (const [key, val] of Object.entries(savedDiffs)) {
        const parts = key.split(',');
        if (parts.length !== 3) continue;
        const x = Number(parts[0]);
        const y = Number(parts[1]);
        const z = Number(parts[2]);
        if (Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z)) {
          if (this.inBounds(x, y, z) && typeof val === 'number') {
            this.data[this.idx(x, y, z)] = val;
            this.diffs.set(key, val as BlockId);
            this.trackLight(x, y, z, val as BlockId);
          }
        }
      }
    }

    for (const chunk of this.chunks) {
      chunk.dirty = true;
    }
    this.rebuildDirtyChunks(Infinity);
  }

  private placeCanopyTree(
    tx: number,
    baseY: number,
    tz: number,
    trunkHeight: number,
    wood: BlockId,
    leaves: BlockId
  ): void {
    for (let y = 0; y < trunkHeight; y++) {
      if (baseY + y < WORLD_HEIGHT - 1) {
        this.data[this.idx(tx, baseY + y, tz)] = wood;
      }
    }
    const top = baseY + trunkHeight;
    for (let dy = -2; dy <= 1; dy++) {
      const radius = dy === 1 ? 1 : 2;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (dy === -2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          if (dy === 1 && Math.abs(dx) === 1 && Math.abs(dz) === 1) continue;
          const lx = tx + dx;
          const ly = top + dy;
          const lz = tz + dz;
          if (!this.inBounds(lx, ly, lz)) continue;
          if (this.data[this.idx(lx, ly, lz)] === BlockId.Air) {
            this.data[this.idx(lx, ly, lz)] = leaves;
          }
        }
      }
    }
  }

  private placeSpruceTree(tx: number, baseY: number, tz: number, trunkHeight: number): void {
    for (let y = 0; y < trunkHeight; y++) {
      if (baseY + y < WORLD_HEIGHT - 1) {
        this.data[this.idx(tx, baseY + y, tz)] = BlockId.SpruceWood;
      }
    }
    const tiers = [
      { dy: 0, r: 2 },
      { dy: 1, r: 1 },
      { dy: 2, r: 2 },
      { dy: 3, r: 1 },
      { dy: 4, r: 0 },
    ];
    for (const tier of tiers) {
      const ly = baseY + 1 + tier.dy;
      if (ly >= WORLD_HEIGHT) continue;
      for (let dz = -tier.r; dz <= tier.r; dz++) {
        for (let dx = -tier.r; dx <= tier.r; dx++) {
          if (tier.r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          const lx = tx + dx;
          const lz = tz + dz;
          if (!this.inBounds(lx, ly, lz)) continue;
          if (this.data[this.idx(lx, ly, lz)] === BlockId.Air) {
            this.data[this.idx(lx, ly, lz)] = BlockId.SpruceLeaves;
          }
        }
      }
    }
  }

  public getSpawnPosition(): { x: number; y: number; z: number } {
    const sx = Math.floor(this.width * 0.5);
    const sz = Math.floor(this.depth * 0.5);
    const topY = this.findHighestSolid(sx, sz);
    return { x: sx + 0.5, y: Math.max(SEA_LEVEL + 2, topY + 1.05), z: sz + 0.5 };
  }

  public findHighestSolid(x: number, z: number): number {
    const ix = Math.max(0, Math.min(this.width - 1, Math.floor(x)));
    const iz = Math.max(0, Math.min(this.depth - 1, Math.floor(z)));
    for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
      const b = this.data[this.idx(ix, y, iz)] as BlockId;
      if (isBlockSolid(b) || isBlockFluid(b)) return y;
    }
    return SEA_LEVEL;
  }

  public serializeDiffs(): Record<string, number> {
    const out: Record<string, number> = {};
    this.diffs.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  }

  public rebuildDirtyChunks(maxCount = 2): number {
    let built = 0;
    for (const chunk of this.chunks) {
      if (!chunk.dirty) continue;
      this.rebuildChunk(chunk);
      chunk.dirty = false;
      built++;
      if (built >= maxCount) break;
    }
    return built;
  }

  public updateChunkVisibility(px: number, pz: number, maxRadiusChunks: number): number {
    const pcx = px / CHUNK_SIZE;
    const pcz = pz / CHUNK_SIZE;
    let visible = 0;
    for (const chunk of this.chunks) {
      const d = Math.hypot(chunk.cx + 0.5 - pcx, chunk.cz + 0.5 - pcz);
      const show = d <= maxRadiusChunks;
      chunk.group.visible = show;
      if (show) visible++;
    }
    return visible;
  }

  private vertexAO(side1: boolean, side2: boolean, corner: boolean): number {
    if (side1 && side2) return 3;
    return (side1 ? 1 : 0) + (side2 ? 1 : 0) + (corner ? 1 : 0);
  }

  private isSolidForAO(x: number, y: number, z: number): boolean {
    if (y < 0) return true;
    if (y >= WORLD_HEIGHT || x < 0 || x >= this.width || z < 0 || z >= this.depth) return false;
    return isBlockOpaque(this.data[this.idx(x, y, z)] as BlockId);
  }

  private pushQuad(
    posArr: number[],
    normArr: number[],
    uvArr: number[],
    colArr: number[],
    idxArr: number[],
    corners: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]],
    normal: [number, number, number],
    tileIdx: number,
    r: number,
    g: number,
    b: number
  ): void {
    const uv = getTileUV(tileIdx);
    const base = posArr.length / 3;
    const uCoords = [uv.u0, uv.u1, uv.u1, uv.u0];
    const vCoords = [uv.v0, uv.v0, uv.v1, uv.v1];
    for (let c = 0; c < 4; c++) {
      posArr.push(corners[c][0], corners[c][1], corners[c][2]);
      normArr.push(normal[0], normal[1], normal[2]);
      uvArr.push(uCoords[c], vCoords[c]);
      colArr.push(r, g, b);
    }
    idxArr.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  private rebuildChunk(chunk: ChunkMeshGroup): void {
    chunk.dispose();

    const startX = chunk.cx * CHUNK_SIZE;
    const startZ = chunk.cz * CHUNK_SIZE;
    const endX = Math.min(this.width, startX + CHUNK_SIZE);
    const endZ = Math.min(this.depth, startZ + CHUNK_SIZE);

    const opaquePos: number[] = [];
    const opaqueNorm: number[] = [];
    const opaqueUV: number[] = [];
    const opaqueCol: number[] = [];
    const opaqueIdx: number[] = [];

    const cutPos: number[] = [];
    const cutNorm: number[] = [];
    const cutUV: number[] = [];
    const cutCol: number[] = [];
    const cutIdx: number[] = [];

    const waterPos: number[] = [];
    const waterNorm: number[] = [];
    const waterUV: number[] = [];
    const waterCol: number[] = [];
    const waterIdx: number[] = [];

    const glassPos: number[] = [];
    const glassNorm: number[] = [];
    const glassUV: number[] = [];
    const glassCol: number[] = [];
    const glassIdx: number[] = [];

    for (let y = 0; y < WORLD_HEIGHT; y++) {
      for (let wz = startZ; wz < endZ; wz++) {
        for (let wx = startX; wx < endX; wx++) {
          const id = this.data[this.idx(wx, y, wz)] as BlockId;
          if (id === BlockId.Air) continue;
          const def = BLOCK_DEFS[id];
          if (!def) continue;

          // Crossed billboard flowers (Poppy / Dandelion)
          if (def.crossMesh) {
            this.pushQuad(
              cutPos, cutNorm, cutUV, cutCol, cutIdx,
              [
                [wx + 0.15, y, wz + 0.15],
                [wx + 0.85, y, wz + 0.85],
                [wx + 0.85, y + 0.82, wz + 0.85],
                [wx + 0.15, y + 0.82, wz + 0.15],
              ],
              [0, 1, 0], def.texTop, 0.96, 0.96, 0.96
            );
            this.pushQuad(
              cutPos, cutNorm, cutUV, cutCol, cutIdx,
              [
                [wx + 0.85, y, wz + 0.15],
                [wx + 0.15, y, wz + 0.85],
                [wx + 0.15, y + 0.82, wz + 0.85],
                [wx + 0.85, y + 0.82, wz + 0.15],
              ],
              [0, 1, 0], def.texTop, 0.9, 0.9, 0.9
            );
            continue;
          }

          // Mini upright torch stick + bright flame tip
          if (def.isTorch) {
            const x0 = wx + 0.42;
            const x1 = wx + 0.58;
            const z0 = wz + 0.42;
            const z1 = wz + 0.58;
            const h = 0.68;
            this.pushQuad(cutPos, cutNorm, cutUV, cutCol, cutIdx, [[x0, y, z1], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z1]], [0, 0, 1], def.texTop, 1.0, 0.96, 0.85);
            this.pushQuad(cutPos, cutNorm, cutUV, cutCol, cutIdx, [[x1, y, z0], [x0, y, z0], [x0, y + h, z0], [x1, y + h, z0]], [0, 0, -1], def.texTop, 1.0, 0.96, 0.85);
            this.pushQuad(cutPos, cutNorm, cutUV, cutCol, cutIdx, [[x1, y, z1], [x1, y, z0], [x1, y + h, z0], [x1, y + h, z1]], [1, 0, 0], def.texTop, 1.0, 0.96, 0.85);
            this.pushQuad(cutPos, cutNorm, cutUV, cutCol, cutIdx, [[x0, y, z0], [x0, y, z1], [x0, y + h, z1], [x0, y + h, z0]], [-1, 0, 0], def.texTop, 1.0, 0.96, 0.85);
            this.pushQuad(cutPos, cutNorm, cutUV, cutCol, cutIdx, [[x0, y + h, z1], [x1, y + h, z1], [x1, y + h, z0], [x0, y + h, z0]], [0, 1, 0], 13, 1.0, 0.94, 0.65);
            continue;
          }

          const isWater = id === BlockId.Water;
          const isGlass = id === BlockId.Glass || id === BlockId.Ice;
          const isLeaves =
            id === BlockId.Leaves || id === BlockId.BirchLeaves || id === BlockId.SpruceLeaves;

          const posArr = isWater ? waterPos : isGlass ? glassPos : opaquePos;
          const normArr = isWater ? waterNorm : isGlass ? glassNorm : opaqueNorm;
          const uvArr = isWater ? waterUV : isGlass ? glassUV : opaqueUV;
          const colArr = isWater ? waterCol : isGlass ? glassCol : opaqueCol;
          const idxArr = isWater ? waterIdx : isGlass ? glassIdx : opaqueIdx;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = wx + face.dir[0];
            const ny = y + face.dir[1];
            const nz = wz + face.dir[2];

            if (ny < 0) continue;
            const neighbor = this.getBlock(nx, ny, nz);

            if (isWater) {
              if (neighbor === BlockId.Water) continue;
              if (neighbor !== BlockId.Air && isBlockOpaque(neighbor)) continue;
            } else if (isGlass) {
              if (neighbor === id) continue;
              if (neighbor !== BlockId.Air && isBlockOpaque(neighbor)) continue;
            } else if (isLeaves) {
              if (neighbor !== BlockId.Air && isBlockOpaque(neighbor)) continue;
              if (
                (neighbor === BlockId.Leaves ||
                  neighbor === BlockId.BirchLeaves ||
                  neighbor === BlockId.SpruceLeaves) &&
                f % 2 === 1 &&
                !this.isAdjacentToAir(nx, ny, nz)
              ) {
                continue;
              }
            } else {
              if (isBlockOpaque(neighbor)) continue;
            }

            const tileIdx =
              face.slot === 'top' ? def.texTop : face.slot === 'bottom' ? def.texBottom : def.texSide;
            const uvTile = getTileUV(tileIdx);

            const baseVert = posArr.length / 3;
            const aoVals: [number, number, number, number] = [0, 0, 0, 0];
            const waterTopDrop = isWater && this.getBlock(wx, y + 1, wz) !== BlockId.Water ? 0.14 : 0;

            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              posArr.push(
                wx + corner[0],
                y + corner[1] - (corner[1] === 1 ? waterTopDrop : 0),
                wz + corner[2]
              );
              normArr.push(face.dir[0], face.dir[1], face.dir[2]);
              uvArr.push(
                face.uvs[c][0] === 0 ? uvTile.u0 : uvTile.u1,
                face.uvs[c][1] === 0 ? uvTile.v0 : uvTile.v1
              );

              let aoLevel = 0;
              if (!isWater && !isGlass && !def.emissive) {
                const sgnX = corner[0] === 1 ? 1 : -1;
                const sgnY = corner[1] === 1 ? 1 : -1;
                const sgnZ = corner[2] === 1 ? 1 : -1;
                if (face.dir[1] !== 0) {
                  aoLevel = this.vertexAO(
                    this.isSolidForAO(wx + sgnX, ny, wz),
                    this.isSolidForAO(wx, ny, wz + sgnZ),
                    this.isSolidForAO(wx + sgnX, ny, wz + sgnZ)
                  );
                } else if (face.dir[0] !== 0) {
                  aoLevel = this.vertexAO(
                    this.isSolidForAO(nx, y + sgnY, wz),
                    this.isSolidForAO(nx, y, wz + sgnZ),
                    this.isSolidForAO(nx, y + sgnY, wz + sgnZ)
                  );
                } else {
                  aoLevel = this.vertexAO(
                    this.isSolidForAO(wx + sgnX, y, nz),
                    this.isSolidForAO(wx, y + sgnY, nz),
                    this.isSolidForAO(wx + sgnX, y + sgnY, nz)
                  );
                }
              }
              aoVals[c] = aoLevel;

              const light = def.emissive ? 1.15 : face.shade * AO_CURVE[aoLevel];
              if (def.emissive) {
                colArr.push(Math.min(1, light), Math.min(1, light * 0.94), Math.min(1, light * 0.72));
              } else {
                colArr.push(light, light, light);
              }
            }

            if (aoVals[0] + aoVals[2] > aoVals[1] + aoVals[3]) {
              idxArr.push(baseVert + 1, baseVert + 2, baseVert + 3, baseVert + 1, baseVert + 3, baseVert);
            } else {
              idxArr.push(baseVert, baseVert + 1, baseVert + 2, baseVert, baseVert + 2, baseVert + 3);
            }
          }
        }
      }
    }

    if (opaquePos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(opaquePos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(opaqueNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(opaqueUV, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(opaqueCol, 3));
      geo.setIndex(opaqueIdx);
      geo.computeBoundingSphere();
      chunk.opaqueMesh = new THREE.Mesh(geo, this.opaqueMat);
      chunk.opaqueMesh.castShadow = this.shadowsEnabled;
      chunk.opaqueMesh.receiveShadow = this.shadowsEnabled;
      chunk.opaqueMesh.matrixAutoUpdate = false;
      chunk.group.add(chunk.opaqueMesh);
    }

    if (cutPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(cutPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(cutNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(cutUV, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cutCol, 3));
      geo.setIndex(cutIdx);
      geo.computeBoundingSphere();
      chunk.cutoutMesh = new THREE.Mesh(geo, this.cutoutMat);
      chunk.cutoutMesh.matrixAutoUpdate = false;
      chunk.group.add(chunk.cutoutMesh);
    }

    if (glassPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(glassPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(glassNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(glassUV, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(glassCol, 3));
      geo.setIndex(glassIdx);
      geo.computeBoundingSphere();
      chunk.glassMesh = new THREE.Mesh(geo, this.glassMat);
      chunk.glassMesh.renderOrder = 1;
      chunk.glassMesh.matrixAutoUpdate = false;
      chunk.group.add(chunk.glassMesh);
    }

    if (waterPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(waterPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(waterNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(waterUV, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(waterCol, 3));
      geo.setIndex(waterIdx);
      geo.computeBoundingSphere();
      chunk.waterMesh = new THREE.Mesh(geo, this.waterMat);
      chunk.waterMesh.renderOrder = 2;
      chunk.waterMesh.matrixAutoUpdate = false;
      chunk.group.add(chunk.waterMesh);
    }
  }

  private isAdjacentToAir(x: number, y: number, z: number): boolean {
    return (
      this.getBlock(x + 1, y, z) === BlockId.Air ||
      this.getBlock(x - 1, y, z) === BlockId.Air ||
      this.getBlock(x, y + 1, z) === BlockId.Air ||
      this.getBlock(x, y - 1, z) === BlockId.Air ||
      this.getBlock(x, y, z + 1) === BlockId.Air ||
      this.getBlock(x, y, z - 1) === BlockId.Air
    );
  }
}
