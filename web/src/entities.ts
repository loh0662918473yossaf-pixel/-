import * as THREE from 'three';
import { BlockId, isBlockSolid } from './blocks';
import { GAME_MODE_INFO, GameModeType } from './config';
import { ItemId } from './items';

export type MobKind = 'sheep' | 'cow' | 'zombie' | 'slime';

export interface MobDrop {
  itemId: number;
  count: number;
}

export interface MobEntity {
  id: number;
  kind: MobKind;
  hostile: boolean;
  group: THREE.Group;
  bodyMat: THREE.MeshLambertMaterial;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  radius: number;
  height: number;
  walkPhase: number;
  aiTimer: number;
  hurtFlash: number;
  attackCooldown: number;
}

export interface MobHitResult {
  mob: MobEntity;
  killed: boolean;
  drops: MobDrop[];
}

export interface MobUpdateResult {
  playerDamage: number;
  attackerX: number;
  attackerZ: number;
}

const ANIMAL_CAP = 8;

export class EntityManager {
  public readonly group = new THREE.Group();
  private readonly mobs: MobEntity[] = [];
  private nextId = 1;
  private spawnTimer = 2.0;

  private readonly sharedBox = new THREE.BoxGeometry(1, 1, 1);

  public clear(): void {
    for (const m of this.mobs) {
      this.group.remove(m.group);
      m.bodyMat.dispose();
    }
    this.mobs.length = 0;
    this.spawnTimer = 1.5;
  }

  public getCount(): number {
    return this.mobs.length;
  }

  private createMobMesh(kind: MobKind): {
    root: THREE.Group;
    bodyMat: THREE.MeshLambertMaterial;
    height: number;
    radius: number;
    maxHp: number;
  } {
    const root = new THREE.Group();
    const legMat = new THREE.MeshLambertMaterial({ color: kind === 'zombie' ? 0x3b4e8c : 0x4b4036 });
    let bodyMat: THREE.MeshLambertMaterial;

    if (kind === 'sheep') {
      bodyMat = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 });
      const body = new THREE.Mesh(this.sharedBox, bodyMat);
      body.scale.set(0.75, 0.56, 1.05);
      body.position.set(0, 0.65, 0);
      root.add(body);

      const head = new THREE.Mesh(
        this.sharedBox,
        new THREE.MeshLambertMaterial({ color: 0xdccab7 })
      );
      head.scale.set(0.42, 0.42, 0.46);
      head.position.set(0, 0.88, 0.62);
      root.add(head);

      const legOffsets = [
        [-0.22, 0.2, 0.34],
        [0.22, 0.2, 0.34],
        [-0.22, 0.2, -0.34],
        [0.22, 0.2, -0.34],
      ];
      for (const [lx, ly, lz] of legOffsets) {
        const leg = new THREE.Mesh(this.sharedBox, legMat);
        leg.scale.set(0.18, 0.4, 0.18);
        leg.position.set(lx, ly, lz);
        root.add(leg);
      }
      return { root, bodyMat, height: 1.15, radius: 0.52, maxHp: 8 };
    }

    if (kind === 'cow') {
      bodyMat = new THREE.MeshLambertMaterial({ color: 0x6b4730 });
      const body = new THREE.Mesh(this.sharedBox, bodyMat);
      body.scale.set(0.84, 0.72, 1.25);
      body.position.set(0, 0.8, 0);
      root.add(body);

      const spot = new THREE.Mesh(
        this.sharedBox,
        new THREE.MeshLambertMaterial({ color: 0xebe6df })
      );
      spot.scale.set(0.86, 0.3, 0.42);
      spot.position.set(0, 0.86, 0.15);
      root.add(spot);

      const head = new THREE.Mesh(this.sharedBox, bodyMat);
      head.scale.set(0.5, 0.48, 0.52);
      head.position.set(0, 1.05, 0.74);
      root.add(head);

      const legOffsets = [
        [-0.26, 0.26, 0.4],
        [0.26, 0.26, 0.4],
        [-0.26, 0.26, -0.4],
        [0.26, 0.26, -0.4],
      ];
      for (const [lx, ly, lz] of legOffsets) {
        const leg = new THREE.Mesh(this.sharedBox, legMat);
        leg.scale.set(0.2, 0.52, 0.2);
        leg.position.set(lx, ly, lz);
        root.add(leg);
      }
      return { root, bodyMat, height: 1.35, radius: 0.58, maxHp: 10 };
    }

    if (kind === 'slime') {
      bodyMat = new THREE.MeshLambertMaterial({
        color: 0x52c456,
        transparent: true,
        opacity: 0.86,
      });
      const body = new THREE.Mesh(this.sharedBox, bodyMat);
      body.scale.set(0.82, 0.82, 0.82);
      body.position.set(0, 0.41, 0);
      root.add(body);

      const core = new THREE.Mesh(
        this.sharedBox,
        new THREE.MeshLambertMaterial({ color: 0x26752d })
      );
      core.scale.set(0.42, 0.42, 0.42);
      core.position.set(0, 0.41, 0);
      root.add(core);
      return { root, bodyMat, height: 0.86, radius: 0.48, maxHp: 8 };
    }

    // Zombie
    bodyMat = new THREE.MeshLambertMaterial({ color: 0x4b8a54 });
    const torso = new THREE.Mesh(
      this.sharedBox,
      new THREE.MeshLambertMaterial({ color: 0x2b9e96 })
    );
    torso.scale.set(0.56, 0.72, 0.3);
    torso.position.set(0, 1.04, 0);
    root.add(torso);

    const head = new THREE.Mesh(this.sharedBox, bodyMat);
    head.scale.set(0.5, 0.5, 0.5);
    head.position.set(0, 1.65, 0);
    root.add(head);

    const armL = new THREE.Mesh(this.sharedBox, bodyMat);
    armL.scale.set(0.22, 0.22, 0.65);
    armL.position.set(-0.39, 1.24, 0.32);
    root.add(armL);

    const armR = new THREE.Mesh(this.sharedBox, bodyMat);
    armR.scale.set(0.22, 0.22, 0.65);
    armR.position.set(0.39, 1.24, 0.32);
    root.add(armR);

    const legL = new THREE.Mesh(this.sharedBox, legMat);
    legL.scale.set(0.24, 0.68, 0.24);
    legL.position.set(-0.15, 0.34, 0);
    root.add(legL);

    const legR = new THREE.Mesh(this.sharedBox, legMat);
    legR.scale.set(0.24, 0.68, 0.24);
    legR.position.set(0.15, 0.34, 0);
    root.add(legR);

    return { root, bodyMat, height: 1.9, radius: 0.45, maxHp: 14 };
  }

  public spawnInitial(
    px: number,
    pz: number,
    spawnAnimals: boolean,
    worldWidth: number,
    worldDepth: number,
    findTopSolid: (x: number, z: number) => number,
    seaLevel: number
  ): void {
    this.clear();
    if (!spawnAnimals) return;

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 10 + Math.random() * 14;
      const x = Math.max(4, Math.min(worldWidth - 4, px + Math.cos(ang) * dist));
      const z = Math.max(4, Math.min(worldDepth - 4, pz + Math.sin(ang) * dist));
      const y = findTopSolid(x, z);
      if (y <= seaLevel) continue;
      this.spawnMob(i % 2 === 0 ? 'sheep' : 'cow', x, y + 1.02, z);
    }
  }

  private spawnMob(kind: MobKind, x: number, y: number, z: number): void {
    const built = this.createMobMesh(kind);
    built.root.position.set(x, y, z);
    this.group.add(built.root);
    this.mobs.push({
      id: this.nextId++,
      kind,
      hostile: kind === 'zombie' || kind === 'slime',
      group: built.root,
      bodyMat: built.bodyMat,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.random() * Math.PI * 2,
      hp: built.maxHp,
      maxHp: built.maxHp,
      radius: built.radius,
      height: built.height,
      walkPhase: Math.random() * Math.PI * 2,
      aiTimer: 1 + Math.random() * 3,
      hurtFlash: 0,
      attackCooldown: 0.6,
    });
  }

  public update(
    dt: number,
    px: number,
    py: number,
    pz: number,
    gameMode: GameModeType,
    spawnAnimals: boolean,
    spawnEnemies: boolean,
    nightFactor: number,
    worldWidth: number,
    worldDepth: number,
    getBlock: (x: number, y: number, z: number) => BlockId,
    findTopSolid: (x: number, z: number) => number,
    seaLevel: number
  ): MobUpdateResult {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    const modeInfo = GAME_MODE_INFO[gameMode];
    const result: MobUpdateResult = { playerDamage: 0, attackerX: px, attackerZ: pz };

    // Remove mobs if player disabled spawning
    if (!spawnAnimals || !spawnEnemies) {
      for (let i = this.mobs.length - 1; i >= 0; i--) {
        const m = this.mobs[i];
        if ((!spawnAnimals && !m.hostile) || ((!spawnEnemies || modeInfo.isCreative) && m.hostile)) {
          this.group.remove(m.group);
          m.bodyMat.dispose();
          this.mobs.splice(i, 1);
        }
      }
    }

    // Periodic ambient spawning around player
    this.spawnTimer -= clampedDt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 4.5;
      const animals = this.mobs.filter((m) => !m.hostile).length;
      const enemies = this.mobs.filter((m) => m.hostile).length;

      if (spawnAnimals && animals < ANIMAL_CAP) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 16 + Math.random() * 14;
        const x = Math.max(4, Math.min(worldWidth - 4, px + Math.cos(ang) * dist));
        const z = Math.max(4, Math.min(worldDepth - 4, pz + Math.sin(ang) * dist));
        const y = findTopSolid(x, z);
        if (y > seaLevel && getBlock(Math.floor(x), y, Math.floor(z)) !== BlockId.Water) {
          this.spawnMob(Math.random() < 0.55 ? 'sheep' : 'cow', x, y + 1.02, z);
        }
      }

      const wantEnemies = spawnEnemies && !modeInfo.isCreative && nightFactor > 0.45;
      if (wantEnemies && enemies < modeInfo.enemyCap) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 18 + Math.random() * 14;
        const x = Math.max(4, Math.min(worldWidth - 4, px + Math.cos(ang) * dist));
        const z = Math.max(4, Math.min(worldDepth - 4, pz + Math.sin(ang) * dist));
        const y = findTopSolid(x, z);
        if (y > seaLevel) {
          this.spawnMob(Math.random() < 0.65 ? 'zombie' : 'slime', x, y + 1.02, z);
        }
      }
    }

    // Update each mob
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      const dx = px - m.x;
      const dz = pz - m.z;
      const dist = Math.hypot(dx, dz);

      // Despawn far-away mobs
      if (dist > 56) {
        this.group.remove(m.group);
        m.bodyMat.dispose();
        this.mobs.splice(i, 1);
        continue;
      }

      m.attackCooldown = Math.max(0, m.attackCooldown - clampedDt);
      if (m.hurtFlash > 0) {
        m.hurtFlash = Math.max(0, m.hurtFlash - clampedDt);
        m.bodyMat.emissive.setHex(m.hurtFlash > 0 ? 0xcc2222 : 0x000000);
      }

      // AI target velocity
      let targetSpeed = 0;
      if (m.hostile && !modeInfo.isCreative && dist < 18) {
        m.yaw = Math.atan2(dx, dz);
        targetSpeed = m.kind === 'slime' ? 2.1 : 2.35;
      } else {
        m.aiTimer -= clampedDt;
        if (m.aiTimer <= 0) {
          m.aiTimer = 2.0 + Math.random() * 4.0;
          if (Math.random() < 0.65) {
            m.yaw = Math.random() * Math.PI * 2;
            targetSpeed = 1.15;
          } else {
            targetSpeed = 0;
          }
        } else {
          targetSpeed = Math.hypot(m.vx, m.vz) > 0.3 ? 1.05 : 0;
        }
      }

      const tx = Math.sin(m.yaw) * targetSpeed;
      const tz = Math.cos(m.yaw) * targetSpeed;
      m.vx += (tx - m.vx) * Math.min(1, clampedDt * 5.0);
      m.vz += (tz - m.vz) * Math.min(1, clampedDt * 5.0);

      // Gravity
      m.vy -= 20 * clampedDt;
      if (m.vy < -22) m.vy = -22;

      // Simple block-aware step + 1-block hop
      const nx = Math.max(2, Math.min(worldWidth - 2, m.x + m.vx * clampedDt));
      const nz = Math.max(2, Math.min(worldDepth - 2, m.z + m.vz * clampedDt));
      const footY = Math.floor(m.y + 0.1);
      const blocked =
        isBlockSolid(getBlock(Math.floor(nx), footY, Math.floor(nz))) ||
        isBlockSolid(getBlock(Math.floor(nx), footY + 1, Math.floor(nz)));

      if (!blocked) {
        m.x = nx;
        m.z = nz;
      } else {
        const canHop =
          !isBlockSolid(getBlock(Math.floor(nx), footY + 1, Math.floor(nz))) &&
          !isBlockSolid(getBlock(Math.floor(nx), footY + 2, Math.floor(nz)));
        if (canHop && Math.abs(m.vy) < 0.5) {
          m.vy = 6.9;
        } else {
          m.yaw += Math.PI * 0.65;
          m.vx *= -0.4;
          m.vz *= -0.4;
        }
      }

      const ny = m.y + m.vy * clampedDt;
      if (isBlockSolid(getBlock(Math.floor(m.x), Math.floor(ny), Math.floor(m.z)))) {
        m.y = Math.floor(ny) + 1;
        m.vy = 0;
        if (m.kind === 'slime' && targetSpeed > 0.5 && Math.random() < clampedDt * 1.9) {
          m.vy = 5.4;
        }
      } else {
        m.y = Math.max(1, ny);
      }

      // Hostile melee attack check
      if (
        m.hostile &&
        !modeInfo.isCreative &&
        dist < 1.35 &&
        Math.abs(py - m.y) < 1.8 &&
        m.attackCooldown <= 0
      ) {
        m.attackCooldown = 1.25;
        result.playerDamage += modeInfo.enemyDamage;
        result.attackerX = m.x;
        result.attackerZ = m.z;
      }

      // Sync visual transform & gentle bob
      m.walkPhase += Math.hypot(m.vx, m.vz) * clampedDt * 5.2;
      m.group.position.set(m.x, m.y + Math.abs(Math.sin(m.walkPhase)) * 0.04, m.z);
      m.group.rotation.y = m.yaw;
    }

    return result;
  }

  public raycastAndHit(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    damage: number
  ): MobHitResult | null {
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-5) return null;
    const ndx = dx / len;
    const ndy = dy / len;
    const ndz = dz / len;

    let best: MobEntity | null = null;
    let bestT = maxDist;

    for (const m of this.mobs) {
      const cx = m.x;
      const cy = m.y + m.height * 0.52;
      const cz = m.z;
      const rx = cx - ox;
      const ry = cy - oy;
      const rz = cz - oz;
      const t = rx * ndx + ry * ndy + rz * ndz;
      if (t < 0 || t > bestT) continue;
      const px = ox + ndx * t - cx;
      const py = oy + ndy * t - cy;
      const pz = oz + ndz * t - cz;
      const horiz = Math.hypot(px, pz);
      if (horiz <= m.radius + 0.25 && Math.abs(py) <= m.height * 0.65) {
        bestT = t;
        best = m;
      }
    }

    if (!best) return null;
    best.hp -= damage;
    best.hurtFlash = 0.26;
    best.vx += ndx * 5.4;
    best.vz += ndz * 5.4;
    best.vy = 3.8;

    const killed = best.hp <= 0;
    let drops: MobDrop[] = [];
    if (killed) {
      if (best.kind === 'sheep') {
        drops = [
          { itemId: BlockId.WoolWhite, count: 2 },
          { itemId: ItemId.RawMeat, count: 1 },
        ];
      } else if (best.kind === 'cow') {
        drops = [{ itemId: ItemId.RawMeat, count: 2 }];
      } else if (best.kind === 'zombie') {
        drops = [{ itemId: ItemId.Apple, count: 1 }];
      } else {
        drops = [{ itemId: BlockId.Glowstone, count: 1 }];
      }
      this.group.remove(best.group);
      best.bodyMat.dispose();
      const idx = this.mobs.indexOf(best);
      if (idx >= 0) this.mobs.splice(idx, 1);
    }

    return { mob: best, killed, drops };
  }

  public dispose(): void {
    this.clear();
    this.sharedBox.dispose();
  }
}
