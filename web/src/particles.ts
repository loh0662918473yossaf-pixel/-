import * as THREE from 'three';
import { BLOCK_DEFS, BlockId } from './blocks';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  gravity: number;
  life: number;
  maxLife: number;
}

interface PlacePop {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface ItemDropAnim {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  groundY: number;
  life: number;
  maxLife: number;
  phase: number;
}

interface SlashArc {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

/**
 * Pooled voxel debris bursts, item drop animations, pickup sparkles, sword slashes,
 * jump/land dust, water splashes, torch flame sparks, enchantment glow, and ambient motes.
 */
export class ParticleSystem {
  public readonly group = new THREE.Group();
  private readonly particles: Particle[] = [];
  private readonly pops: PlacePop[] = [];
  private readonly drops: ItemDropAnim[] = [];
  private readonly slashes: SlashArc[] = [];
  private readonly sharedGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private readonly dropGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  private readonly popGeo = new THREE.BoxGeometry(1.04, 1.04, 1.04);
  private readonly slashGeo = new THREE.BoxGeometry(1.25, 0.09, 0.18);
  private readonly materialCache = new Map<number, THREE.MeshLambertMaterial>();
  private torchAccum = 0;
  private ambientAccum = 0;
  private enchantAccum = 0;

  private getMaterial(colorHex: number): THREE.MeshLambertMaterial {
    let mat = this.materialCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshLambertMaterial({ color: colorHex });
      this.materialCache.set(colorHex, mat);
    }
    return mat;
  }

  private pushParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    scale: number,
    life: number,
    gravity = 14.5
  ): void {
    if (this.particles.length >= 88) {
      const oldest = this.particles.shift()!;
      this.group.remove(oldest.mesh);
    }
    const mesh = new THREE.Mesh(this.sharedGeo, this.getMaterial(colorHex));
    mesh.scale.setScalar(scale);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.particles.push({
      mesh,
      vx,
      vy,
      vz,
      rx: (Math.random() - 0.5) * 9,
      ry: (Math.random() - 0.5) * 9,
      gravity,
      life,
      maxLife: life,
    });
  }

  public spawnBlockBurst(bx: number, by: number, bz: number, blockId: BlockId, count = 10): void {
    const color = BLOCK_DEFS[blockId]?.particleColor ?? 0xffffff;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.5;
      this.pushParticle(
        bx + 0.15 + Math.random() * 0.7,
        by + 0.15 + Math.random() * 0.7,
        bz + 0.15 + Math.random() * 0.7,
        Math.cos(angle) * spd,
        2.0 + Math.random() * 2.8,
        Math.sin(angle) * spd,
        color,
        0.65 + Math.random() * 0.7,
        0.36 + Math.random() * 0.25
      );
    }
  }

  public spawnWaterSplash(x: number, y: number, z: number, count = 12): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * 2.6;
      this.pushParticle(
        x + (Math.random() - 0.5) * 0.5,
        y + 0.1,
        z + (Math.random() - 0.5) * 0.5,
        Math.cos(ang) * spd,
        2.4 + Math.random() * 3.0,
        Math.sin(ang) * spd,
        i % 3 === 0 ? 0xd4f1ff : 0x3b9eff,
        0.55 + Math.random() * 0.45,
        0.35 + Math.random() * 0.2,
        12.0
      );
    }
  }

  public spawnPlacePop(bx: number, by: number, bz: number, colorHex: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.48,
      wireframe: false,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.popGeo, mat);
    mesh.position.set(bx + 0.5, by + 0.5, bz + 0.5);
    mesh.scale.setScalar(0.84);
    this.group.add(mesh);
    this.pops.push({ mesh, mat, life: 0.18, maxLife: 0.18 });
  }

  public spawnTorchSparks(positions: Array<{ x: number; y: number; z: number }>, dt: number): void {
    this.torchAccum += dt;
    if (this.torchAccum < 0.22 || positions.length === 0) return;
    this.torchAccum = 0;
    const sample = positions.slice(0, 6);
    for (const p of sample) {
      if (Math.random() > 0.65) continue;
      this.pushParticle(
        p.x + (Math.random() - 0.5) * 0.08,
        p.y + 0.08,
        p.z + (Math.random() - 0.5) * 0.08,
        (Math.random() - 0.5) * 0.25,
        0.9 + Math.random() * 0.6,
        (Math.random() - 0.5) * 0.25,
        Math.random() < 0.5 ? 0xffcc44 : 0xff6e2b,
        0.36,
        0.38,
        -0.4
      );
    }
  }

  public spawnItemDropAnim(bx: number, by: number, bz: number, blockId: BlockId): void {
    const color = BLOCK_DEFS[blockId]?.particleColor ?? 0xffffff;
    if (this.drops.length >= 16) {
      const oldest = this.drops.shift()!;
      this.group.remove(oldest.mesh);
    }
    const mesh = new THREE.Mesh(this.dropGeo, this.getMaterial(color));
    mesh.position.set(bx + 0.5, by + 0.45, bz + 0.5);
    this.group.add(mesh);
    const ang = Math.random() * Math.PI * 2;
    this.drops.push({
      mesh,
      vx: Math.cos(ang) * 0.85,
      vy: 3.1,
      vz: Math.sin(ang) * 0.85,
      groundY: by + 0.24,
      life: 0.95,
      maxLife: 0.95,
      phase: Math.random() * Math.PI * 2,
    });
  }

  public spawnPickupSparkles(x: number, y: number, z: number, colorHex = 0x7ef79c, count = 8): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 0.6 + Math.random() * 1.1;
      this.pushParticle(
        x + (Math.random() - 0.5) * 0.35,
        y + 0.2 + Math.random() * 0.4,
        z + (Math.random() - 0.5) * 0.35,
        Math.cos(ang) * spd,
        1.1 + Math.random() * 1.5,
        Math.sin(ang) * spd,
        i % 2 === 0 ? colorHex : 0xfff59e,
        0.42,
        0.34,
        -0.8
      );
    }
  }

  public spawnSwordSlash(
    px: number,
    py: number,
    pz: number,
    dirX: number,
    dirY: number,
    dirZ: number,
    colorHex = 0xe8f9ff
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.slashGeo, mat);
    mesh.position.set(px + dirX * 1.2, py + dirY * 1.05 - 0.08, pz + dirZ * 1.2);
    mesh.rotation.y = Math.atan2(dirX, dirZ);
    mesh.rotation.z = -0.35;
    this.group.add(mesh);
    this.slashes.push({ mesh, mat, life: 0.16, maxLife: 0.16 });

    for (let i = 0; i < 6; i++) {
      this.pushParticle(
        mesh.position.x + (Math.random() - 0.5) * 0.5,
        mesh.position.y + (Math.random() - 0.5) * 0.25,
        mesh.position.z + (Math.random() - 0.5) * 0.5,
        dirX * 2.2 + (Math.random() - 0.5) * 2.2,
        0.6 + Math.random() * 1.4,
        dirZ * 2.2 + (Math.random() - 0.5) * 2.2,
        i % 2 === 0 ? colorHex : 0x72ebff,
        0.38,
        0.24,
        2.5
      );
    }
  }

  public spawnJumpDust(x: number, y: number, z: number, colorHex = 0xd8dfd5): void {
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
      const spd = 0.7 + Math.random() * 0.9;
      this.pushParticle(
        x + Math.cos(ang) * 0.18,
        y + 0.08,
        z + Math.sin(ang) * 0.18,
        Math.cos(ang) * spd,
        0.55 + Math.random() * 0.5,
        Math.sin(ang) * spd,
        colorHex,
        0.48,
        0.28,
        4.5
      );
    }
  }

  public spawnLandDust(x: number, y: number, z: number, fallSpeed: number, colorHex = 0xc9b99f): void {
    const count = Math.min(14, Math.max(6, Math.round(fallSpeed * 0.9)));
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.35;
      const spd = 1.1 + Math.random() * (0.9 + Math.min(2.0, fallSpeed * 0.12));
      this.pushParticle(
        x + Math.cos(ang) * 0.22,
        y + 0.06,
        z + Math.sin(ang) * 0.22,
        Math.cos(ang) * spd,
        0.8 + Math.random() * 1.1,
        Math.sin(ang) * spd,
        colorHex,
        0.55 + Math.random() * 0.35,
        0.36,
        7.5
      );
    }
  }

  public spawnEnchantGlow(x: number, y: number, z: number, dt: number): void {
    this.enchantAccum += dt;
    if (this.enchantAccum < 0.24) return;
    this.enchantAccum = 0;
    const ang = Math.random() * Math.PI * 2;
    this.pushParticle(
      x + Math.cos(ang) * 0.55,
      y + 0.4 + Math.random() * 0.8,
      z + Math.sin(ang) * 0.55,
      (Math.random() - 0.5) * 0.25,
      0.75 + Math.random() * 0.55,
      (Math.random() - 0.5) * 0.25,
      Math.random() < 0.5 ? 0x62f5ff : 0xb382ff,
      0.32,
      0.55,
      -0.6
    );
  }

  public spawnAmbientMotes(px: number, py: number, pz: number, dt: number, isNight: boolean): void {
    this.ambientAccum += dt;
    if (this.ambientAccum < (isNight ? 0.38 : 0.65)) return;
    this.ambientAccum = 0;
    this.pushParticle(
      px + (Math.random() - 0.5) * 18,
      py + 0.2 + Math.random() * 5.2,
      pz + (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 0.35,
      (Math.random() - 0.3) * 0.28,
      (Math.random() - 0.5) * 0.35,
      isNight ? 0xdff56e : 0xf4ffd1,
      isNight ? 0.32 : 0.25,
      1.6 + Math.random() * 0.9,
      -0.08
    );
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;

      const t = p.life / p.maxLife;
      p.mesh.scale.setScalar(0.28 + t * 0.72);
    }

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.group.remove(d.mesh);
        this.drops.splice(i, 1);
        continue;
      }
      d.vy -= 12.5 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      if (d.mesh.position.y < d.groundY) {
        d.mesh.position.y = d.groundY;
        d.vy = Math.abs(d.vy) > 1.2 ? Math.abs(d.vy) * 0.38 : 0;
        d.vx *= 0.65;
        d.vz *= 0.65;
      }
      d.mesh.rotation.y += dt * 3.8;
      const t = d.life / d.maxLife;
      if (d.vy === 0) {
        d.mesh.position.y = d.groundY + Math.abs(Math.sin(performance.now() * 0.0055 + d.phase)) * 0.1;
      }
      d.mesh.scale.setScalar(t < 0.25 ? t * 4 : 1);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.group.remove(s.mesh);
        s.mat.dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const p = 1 - s.life / s.maxLife;
      s.mesh.rotation.z = -0.35 + p * 1.45;
      s.mesh.scale.setScalar(0.85 + p * 0.48);
      s.mat.opacity = 0.82 * (1 - p);
    }

    for (let i = this.pops.length - 1; i >= 0; i--) {
      const pop = this.pops[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.group.remove(pop.mesh);
        pop.mat.dispose();
        this.pops.splice(i, 1);
        continue;
      }
      const p = 1 - pop.life / pop.maxLife;
      pop.mesh.scale.setScalar(0.84 + p * 0.28);
      pop.mat.opacity = 0.45 * (1 - p);
    }
  }

  public dispose(): void {
    this.sharedGeo.dispose();
    this.dropGeo.dispose();
    this.popGeo.dispose();
    this.slashGeo.dispose();
    this.pops.forEach((p) => p.mat.dispose());
    this.slashes.forEach((s) => s.mat.dispose());
    this.materialCache.forEach((m) => m.dispose());
    this.materialCache.clear();
  }
}

/**
 * Lightweight 3D weather particles (rain streaks or drifting snowflakes) anchored around the player.
 */
export class WeatherSystem {
  public readonly group = new THREE.Group();
  private readonly count = 340;
  private readonly rainLines: THREE.LineSegments;
  private readonly snowPoints: THREE.Points;
  private readonly rainPos: Float32Array;
  private readonly snowPos: Float32Array;
  private readonly offsets: Float32Array;
  public activeKind: 'clear' | 'rain' | 'snow' = 'clear';

  constructor() {
    this.offsets = new Float32Array(this.count * 3);
    this.rainPos = new Float32Array(this.count * 2 * 3);
    this.snowPos = new Float32Array(this.count * 3);

    for (let i = 0; i < this.count; i++) {
      this.offsets[i * 3] = (Math.random() - 0.5) * 32;
      this.offsets[i * 3 + 1] = Math.random() * 20;
      this.offsets[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }

    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    const rMat = new THREE.LineBasicMaterial({
      color: 0xaad4ff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rGeo, rMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.group.add(this.rainLines);

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    const sMat = new THREE.PointsMaterial({
      color: 0xf6fbff,
      size: 0.24,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(sGeo, sMat);
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.group.add(this.snowPoints);
  }

  public update(dt: number, px: number, py: number, pz: number, kind: 'clear' | 'rain' | 'snow'): void {
    this.activeKind = kind;
    this.rainLines.visible = kind === 'rain';
    this.snowPoints.visible = kind === 'snow';
    if (kind === 'clear') return;

    const now = performance.now() * 0.001;
    const fallSpeed = kind === 'rain' ? 19.0 : 2.3;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      this.offsets[i3 + 1] -= fallSpeed * dt;
      if (this.offsets[i3 + 1] < -6) {
        this.offsets[i3 + 1] = 14;
        this.offsets[i3] = (Math.random() - 0.5) * 32;
        this.offsets[i3 + 2] = (Math.random() - 0.5) * 32;
      }

      const ox = px + this.offsets[i3] + (kind === 'snow' ? Math.sin(now + i * 0.7) * 0.85 : 0);
      const oy = py + this.offsets[i3 + 1];
      const oz = pz + this.offsets[i3 + 2] + (kind === 'snow' ? Math.cos(now * 0.8 + i * 0.5) * 0.65 : 0);

      if (kind === 'rain') {
        const r6 = i * 6;
        this.rainPos[r6] = ox;
        this.rainPos[r6 + 1] = oy;
        this.rainPos[r6 + 2] = oz;
        this.rainPos[r6 + 3] = ox + 0.08;
        this.rainPos[r6 + 4] = oy + 0.78;
        this.rainPos[r6 + 5] = oz;
      } else {
        this.snowPos[i3] = ox;
        this.snowPos[i3 + 1] = oy;
        this.snowPos[i3 + 2] = oz;
      }
    }

    if (kind === 'rain') {
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      (this.snowPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose(): void {
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.snowPoints.geometry.dispose();
    (this.snowPoints.material as THREE.Material).dispose();
  }
}
