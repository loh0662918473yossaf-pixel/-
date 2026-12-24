import { BlockId, isBlockFluid, isBlockSolid } from './blocks';

export const PLAYER_HALF_WIDTH = 0.28;
export const PLAYER_HEIGHT = 1.72;
export const PLAYER_EYE_HEIGHT = 1.54;
export const WORLD_HEIGHT_LIMIT = 44;
const EPS = 0.001;
const MAX_SUBSTEP = 0.2;

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  onGround: boolean;
  inWater: boolean;
  headInWater: boolean;
  flying: boolean;
  coyoteTimer: number;
  jumpBuffer: number;
  bobPhase: number;
}

export interface MoveInput {
  forward: number; // -1..1
  strafe: number; // -1..1
  jumpHeld: boolean;
  flyDown?: boolean;
  sneak?: boolean;
}

export interface PhysicsBounds {
  width: number;
  depth: number;
  height?: number;
}

export function blockOverlapsPlayer(
  bx: number,
  by: number,
  bz: number,
  player: PlayerState
): boolean {
  const minX = player.x - PLAYER_HALF_WIDTH;
  const maxX = player.x + PLAYER_HALF_WIDTH;
  const minY = player.y + EPS;
  const maxY = player.y + PLAYER_HEIGHT - EPS;
  const minZ = player.z - PLAYER_HALF_WIDTH;
  const maxZ = player.z + PLAYER_HALF_WIDTH;

  return bx + 1 > minX && bx < maxX && by + 1 > minY && by < maxY && bz + 1 > minZ && bz < maxZ;
}

function collidesAt(
  x: number,
  y: number,
  z: number,
  getBlock: (x: number, y: number, z: number) => BlockId
): boolean {
  const minX = Math.floor(x - PLAYER_HALF_WIDTH + EPS);
  const maxX = Math.floor(x + PLAYER_HALF_WIDTH - EPS);
  const minY = Math.floor(y + EPS);
  const maxY = Math.floor(y + PLAYER_HEIGHT - EPS);
  const minZ = Math.floor(z - PLAYER_HALF_WIDTH + EPS);
  const maxZ = Math.floor(z + PLAYER_HALF_WIDTH - EPS);

  for (let by = minY; by <= maxY; by++) {
    for (let bz = minZ; bz <= maxZ; bz++) {
      for (let bx = minX; bx <= maxX; bx++) {
        if (isBlockSolid(getBlock(bx, by, bz))) {
          return true;
        }
      }
    }
  }
  return false;
}

export function resolvePlayerOverlap(
  p: PlayerState,
  getBlock: (x: number, y: number, z: number) => BlockId,
  maxHeight = WORLD_HEIGHT_LIMIT
): void {
  if (!collidesAt(p.x, p.y, p.z, getBlock)) return;
  for (let dy = 0; dy <= maxHeight; dy++) {
    const testY = Math.floor(p.y) + dy;
    if (!collidesAt(p.x, testY, p.z, getBlock)) {
      p.y = testY + 0.002;
      p.vy = 0;
      p.onGround = true;
      return;
    }
  }
}

export interface PhysicsResult {
  stepped: boolean;
  stepBlockId: BlockId;
  jumped: boolean;
  landed: boolean;
  fallSpeed: number;
  enteredWater: boolean;
}

function moveAxisX(
  p: PlayerState,
  delta: number,
  maxW: number,
  getBlock: (x: number, y: number, z: number) => BlockId
): void {
  if (Math.abs(delta) < 1e-6) return;
  const steps = Math.max(1, Math.ceil(Math.abs(delta) / MAX_SUBSTEP));
  const step = delta / steps;
  for (let i = 0; i < steps; i++) {
    const nx = Math.max(1.2, Math.min(maxW - 1.2, p.x + step));
    if (!collidesAt(nx, p.y, p.z, getBlock)) {
      p.x = nx;
    } else {
      if (step > 0) {
        const wallX = Math.floor(nx + PLAYER_HALF_WIDTH - EPS);
        p.x = Math.min(p.x, wallX - PLAYER_HALF_WIDTH - EPS);
      } else {
        const wallX = Math.floor(nx - PLAYER_HALF_WIDTH + EPS);
        p.x = Math.max(p.x, wallX + 1 + PLAYER_HALF_WIDTH + EPS);
      }
      p.vx = 0;
      break;
    }
  }
}

function moveAxisZ(
  p: PlayerState,
  delta: number,
  maxD: number,
  getBlock: (x: number, y: number, z: number) => BlockId
): void {
  if (Math.abs(delta) < 1e-6) return;
  const steps = Math.max(1, Math.ceil(Math.abs(delta) / MAX_SUBSTEP));
  const step = delta / steps;
  for (let i = 0; i < steps; i++) {
    const nz = Math.max(1.2, Math.min(maxD - 1.2, p.z + step));
    if (!collidesAt(p.x, p.y, nz, getBlock)) {
      p.z = nz;
    } else {
      if (step > 0) {
        const wallZ = Math.floor(nz + PLAYER_HALF_WIDTH - EPS);
        p.z = Math.min(p.z, wallZ - PLAYER_HALF_WIDTH - EPS);
      } else {
        const wallZ = Math.floor(nz - PLAYER_HALF_WIDTH + EPS);
        p.z = Math.max(p.z, wallZ + 1 + PLAYER_HALF_WIDTH + EPS);
      }
      p.vz = 0;
      break;
    }
  }
}

function moveAxisY(
  p: PlayerState,
  delta: number,
  maxH: number,
  getBlock: (x: number, y: number, z: number) => BlockId
): { hitFloor: boolean } {
  if (Math.abs(delta) < 1e-6) {
    p.onGround = collidesAt(p.x, p.y - 0.02, p.z, getBlock);
    return { hitFloor: false };
  }
  const steps = Math.max(1, Math.ceil(Math.abs(delta) / MAX_SUBSTEP));
  const step = delta / steps;
  let hitFloor = false;

  for (let i = 0; i < steps; i++) {
    const ny = Math.min(maxH + 14, p.y + step);
    if (!collidesAt(p.x, ny, p.z, getBlock)) {
      p.y = ny;
    } else {
      if (step < 0) {
        const minX = Math.floor(p.x - PLAYER_HALF_WIDTH + EPS);
        const maxX = Math.floor(p.x + PLAYER_HALF_WIDTH - EPS);
        const minZ = Math.floor(p.z - PLAYER_HALF_WIDTH + EPS);
        const maxZ = Math.floor(p.z + PLAYER_HALF_WIDTH - EPS);
        const by = Math.floor(ny + EPS);
        let highestTop = Math.floor(p.y + EPS);
        for (let bz = minZ; bz <= maxZ; bz++) {
          for (let bx = minX; bx <= maxX; bx++) {
            if (isBlockSolid(getBlock(bx, by, bz))) {
              highestTop = Math.max(highestTop, by + 1);
            }
          }
        }
        p.y = highestTop;
        hitFloor = true;
      } else {
        const ceilY = Math.floor(ny + PLAYER_HEIGHT - EPS);
        p.y = Math.max(p.y, ceilY - PLAYER_HEIGHT - EPS);
      }
      p.vy = 0;
      break;
    }
  }

  p.onGround = hitFloor || (p.vy <= 0 && collidesAt(p.x, p.y - 0.025, p.z, getBlock));
  return { hitFloor };
}

export function stepPlayerPhysics(
  p: PlayerState,
  input: MoveInput,
  dt: number,
  getBlock: (x: number, y: number, z: number) => BlockId,
  bounds: PhysicsBounds = { width: 80, depth: 80, height: WORLD_HEIGHT_LIMIT }
): PhysicsResult {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  const maxH = bounds.height ?? WORLD_HEIGHT_LIMIT;
  const wasInWater = p.inWater;
  const wasOnGround = p.onGround;
  const prevVy = p.vy;

  resolvePlayerOverlap(p, getBlock, maxH);

  const feetBlock = getBlock(Math.floor(p.x), Math.floor(p.y + 0.25), Math.floor(p.z));
  const eyeBlock = getBlock(Math.floor(p.x), Math.floor(p.y + PLAYER_EYE_HEIGHT), Math.floor(p.z));

  p.inWater = isBlockFluid(feetBlock) || isBlockFluid(eyeBlock);
  p.headInWater = isBlockFluid(eyeBlock);
  const enteredWater = !wasInWater && p.inWater && prevVy < -1.5;

  const sinY = Math.sin(p.yaw);
  const cosY = Math.cos(p.yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  let wishX = fwdX * input.forward + rightX * input.strafe;
  let wishZ = fwdZ * input.forward + rightZ * input.strafe;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  const isSneaking = Boolean(input.sneak) && !p.flying;
  const maxSpeed = p.flying ? 9.8 : p.inWater ? 3.2 : isSneaking ? 2.25 : 5.4;
  const accel = p.flying ? 26 : p.onGround ? 38 : p.inWater ? 14 : 16;
  const alpha = Math.min(1, accel * clampedDt);
  p.vx += (wishX * maxSpeed - p.vx) * alpha;
  p.vz += (wishZ * maxSpeed - p.vz) * alpha;

  if (p.onGround && !p.flying) {
    p.coyoteTimer = 0.12;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - clampedDt);
  }
  p.jumpBuffer = Math.max(0, p.jumpBuffer - clampedDt);

  let jumped = false;
  if (p.flying) {
    let targetVy = 0;
    if (input.jumpHeld) targetVy += 6.8;
    if (input.flyDown) targetVy -= 6.8;
    p.vy += (targetVy - p.vy) * Math.min(1, 14 * clampedDt);
  } else if (p.inWater) {
    const gravity = 4.6;
    p.vy -= gravity * clampedDt;
    if (input.jumpHeld) {
      p.vy = Math.min(p.vy + 18 * clampedDt, 4.1);
    }
    p.vy = Math.max(-3.6, Math.min(4.4, p.vy));
  } else {
    p.vy -= 22.0 * clampedDt;
    if (p.vy < -28) p.vy = -28;

    if ((p.jumpBuffer > 0 || input.jumpHeld) && p.coyoteTimer > 0) {
      p.vy = 8.2;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      jumped = true;
    }
  }

  if (isSneaking && p.onGround) {
    const prevX = p.x;
    const prevZ = p.z;
    moveAxisX(p, p.vx * clampedDt, bounds.width, getBlock);
    if (!collidesAt(p.x, p.y - 0.08, p.z, getBlock)) {
      p.x = prevX;
      p.vx = 0;
    }
    moveAxisZ(p, p.vz * clampedDt, bounds.depth, getBlock);
    if (!collidesAt(p.x, p.y - 0.08, p.z, getBlock)) {
      p.z = prevZ;
      p.vz = 0;
    }
  } else {
    moveAxisX(p, p.vx * clampedDt, bounds.width, getBlock);
    moveAxisZ(p, p.vz * clampedDt, bounds.depth, getBlock);
  }
  const { hitFloor } = moveAxisY(p, p.vy * clampedDt, maxH, getBlock);

  if (p.y < 1.0) {
    p.y = 1.0;
    p.vy = 0;
    p.onGround = true;
  }

  const landed = !wasOnGround && (hitFloor || p.onGround) && !p.flying && !p.inWater && prevVy < -3.5;
  const fallSpeed = landed ? Math.abs(prevVy) : 0;

  // Landing on ground disables flying if descending softly onto surface? No, keep explicit toggle!
  let stepped = false;
  let stepBlockId = BlockId.Grass;
  const hSpeed = Math.hypot(p.vx, p.vz);
  if (p.onGround && !p.flying && hSpeed > 0.65 && !p.inWater) {
    const prevCycle = Math.floor(p.bobPhase / Math.PI);
    p.bobPhase += hSpeed * clampedDt * 2.15;
    const nextCycle = Math.floor(p.bobPhase / Math.PI);
    if (nextCycle > prevCycle) {
      stepped = true;
      stepBlockId = getBlock(Math.floor(p.x), Math.floor(p.y - 0.15), Math.floor(p.z));
    }
  } else if (p.onGround && p.inWater && hSpeed > 0.9) {
    const prevCycle = Math.floor(p.bobPhase / Math.PI);
    p.bobPhase += hSpeed * clampedDt * 1.8;
    if (Math.floor(p.bobPhase / Math.PI) > prevCycle) {
      stepped = true;
      stepBlockId = BlockId.Water;
    }
  } else {
    p.bobPhase *= Math.pow(0.05, clampedDt);
  }

  return { stepped, stepBlockId, jumped, landed, fallSpeed, enteredWater };
}
