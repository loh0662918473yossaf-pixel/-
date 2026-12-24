import { BlockId, isBlockFluid } from './blocks';

export interface RaycastHit {
  /** Hit voxel integer coords */
  x: number;
  y: number;
  z: number;
  /** Empty neighbor voxel where placing a block attaches */
  px: number;
  py: number;
  pz: number;
  /** Hit normal direction */
  nx: number;
  ny: number;
  nz: number;
  distance: number;
  blockId: BlockId;
}

/**
 * Fast, exact Amanatides & Woo 3D DDA voxel raycast.
 * Ignores Air and Fluid blocks so players can cleanly target solid blocks underwater.
 */
export function voxelRaycast(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  getBlock: (x: number, y: number, z: number) => BlockId
): RaycastHit | null {
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return null;
  dx /= len;
  dy /= len;
  dz /= len;

  // Tiny nudge forward prevents degenerate ambiguity when eye sits exactly on a voxel boundary
  const sx = ox + dx * 0.0001;
  const sy = oy + dy * 0.0001;
  const sz = oz + dz * 0.0001;

  let x = Math.floor(sx);
  let y = Math.floor(sy);
  let z = Math.floor(sz);

  const stepX = dx > 0 ? 1 : -1;
  const stepY = dy > 0 ? 1 : -1;
  const stepZ = dz > 0 ? 1 : -1;

  const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : 1e30;
  const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : 1e30;
  const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : 1e30;

  let tMaxX = dx !== 0 ? ((dx > 0 ? x + 1 - sx : sx - x) * tDeltaX) : 1e30;
  let tMaxY = dy !== 0 ? ((dy > 0 ? y + 1 - sy : sy - y) * tDeltaY) : 1e30;
  let tMaxZ = dz !== 0 ? ((dz > 0 ? z + 1 - sz : sz - z) * tDeltaZ) : 1e30;

  let px = x;
  let py = y;
  let pz = z;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  let dist = 0;

  for (let i = 0; i < 128; i++) {
    if (dist > maxDist) return null;

    const id = getBlock(x, y, z);
    if (id !== BlockId.Air && !isBlockFluid(id)) {
      if (i === 0) return null;
      return { x, y, z, px, py, pz, nx, ny, nz, distance: dist, blockId: id };
    }

    px = x;
    py = y;
    pz = z;

    if (tMaxX < tMaxY) {
      if (tMaxX < tMaxZ) {
        x += stepX;
        dist = tMaxX;
        tMaxX += tDeltaX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else {
        z += stepZ;
        dist = tMaxZ;
        tMaxZ += tDeltaZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    } else {
      if (tMaxY < tMaxZ) {
        y += stepY;
        dist = tMaxY;
        tMaxY += tDeltaY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        z += stepZ;
        dist = tMaxZ;
        tMaxZ += tDeltaZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    }
  }
  return null;
}
