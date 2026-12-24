import * as THREE from 'three';
import { BLOCK_DEFS, BlockId, isBlockSolid } from './blocks';
import {
  DEFAULT_WORLD_SETTINGS,
  GameSettings,
  isCreativeMode,
  WeatherMode,
  WorldSettings,
} from './config';
import {
  applyLanguageToDom,
  formatStr,
  getBlockName,
  getItemLocalized,
  getModeLabel,
  t,
} from './i18n';
import { SoundEngine } from './audio';
import { EntityManager } from './entities';
import {
  addItemToInventory,
  createEmptyInventory,
  createStarterInventory,
  getAttackDamage,
  getMiningMultiplier,
  INVENTORY_SIZE,
  InventorySlot,
  ITEM_DEFS,
  ItemId,
} from './items';
import { hashStringToSeed } from './noise';
import { ParticleSystem, WeatherSystem } from './particles';
import {
  blockOverlapsPlayer,
  PLAYER_EYE_HEIGHT,
  PlayerState,
  resolvePlayerOverlap,
  stepPlayerPhysics,
} from './physics';
import { RaycastHit, voxelRaycast } from './raycast';
import {
  CRAFTING_RECIPES,
  craftRecipe,
  createEmptyFurnace,
  findSmeltingRecipe,
  FurnaceState,
  isFuelItem,
  stepFurnace,
} from './recipes';
import {
  deleteWorldData,
  getLastWorldId,
  listSavedWorlds,
  loadGameSettings,
  loadWorldData,
  SavedWorldMeta,
  saveGameSettings,
  saveWorldData,
  WorldSaveData,
} from './storage';
import { buildTextureAtlas, GeneratedAtlas } from './textures';
import { SEA_LEVEL, VoxelWorld, WORLD_HEIGHT } from './world';

export type ScreenMode =
  | 'title'
  | 'create'
  | 'worlds'
  | 'playing'
  | 'inventory'
  | 'crafting'
  | 'furnace'
  | 'chest'
  | 'multiplayer'
  | 'settings'
  | 'paused';

export const CHEST_SIZE = 18;

export interface HudSnapshot {
  mode: ScreenMode;
  fps: number;
  x: number;
  y: number;
  z: number;
  worldName: string;
  seed: number;
  worldSettings: WorldSettings;
  settings: GameSettings;
  modifiedBlocks: number;
  selectedSlot: number;
  inventorySlots: InventorySlot[];
  furnace: FurnaceState;
  activeChestSlots: InventorySlot[];
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  flying: boolean;
  sneaking: boolean;
  isCreative: boolean;
  headInWater: boolean;
  hasTarget: boolean;
  targetName: string;
  targetInteractable: string;
  muted: boolean;
  breakProgress: number;
  damageFlash: number;
  activeWeather: 'clear' | 'rain' | 'snow';
  timeOfDay: number;
  canContinue: boolean;
}

const QUALITY_FOG_OFFSET: Record<GameSettings['graphicsQuality'], number> = {
  low: 0.55,
  balanced: 0.85,
  high: 1.05,
};

export class BlockWorldEngine {
  public readonly atlas: GeneratedAtlas;
  public readonly sound = new SoundEngine();

  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly world: VoxelWorld;
  private readonly particles: ParticleSystem;
  private readonly weather: WeatherSystem;
  private readonly entities: EntityManager;
  private readonly fog: THREE.Fog;

  // Sky, Lighting & Pooled Torch Lights
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly torchLights: THREE.PointLight[] = [];
  private readonly sunMesh: THREE.Mesh;
  private readonly moonMesh: THREE.Mesh;
  private readonly starField: THREE.Points;
  private readonly cloudsGroup: THREE.Group;
  private readonly waterTex: THREE.CanvasTexture;
  private readonly waterMat: THREE.MeshLambertMaterial;

  // Target outline, break crack & held tool/block
  private readonly targetOutline: THREE.LineSegments;
  private readonly crackMesh: THREE.Mesh;
  private readonly heldGroup = new THREE.Group();
  private heldMesh: THREE.Mesh | null = null;
  private heldSwing = 0;

  // Gameplay & Persistence State
  public mode: ScreenMode = 'title';
  private returnMode: ScreenMode = 'playing';
  public worldId = 'world_1';
  public worldSettings: WorldSettings = { ...DEFAULT_WORLD_SETTINGS };
  public settings: GameSettings = loadGameSettings();
  public inventorySlots: InventorySlot[] = createStarterInventory(false);
  public selectedSlot = 0;
  public furnace: FurnaceState = createEmptyFurnace();
  public chests: Record<string, InventorySlot[]> = {};
  public activeChestKey = '';

  public hp = 20;
  public maxHp = 20;
  public hunger = 20;
  public maxHunger = 20;
  private hungerTimer = 0;
  private regenTimer = 0;
  private starveTimer = 0;
  private damageFlash = 0;
  private timeOfDay = 0.24; // 0.24 = crisp bright morning
  private weatherTimer = 0;
  private autoWeather: 'clear' | 'rain' | 'snow' = 'clear';
  private activeWeather: 'clear' | 'rain' | 'snow' = 'clear';

  public readonly player: PlayerState = {
    x: 40.5,
    y: 22,
    z: 40.5,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: -0.35,
    pitch: -0.12,
    onGround: false,
    inWater: false,
    headInWater: false,
    flying: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    bobPhase: 0,
  };
  private smoothYaw = -0.35;
  private smoothPitch = -0.12;
  private lastJumpTapMs = 0;

  // Inputs
  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchJumpHeld = false;
  private flyDownHeld = false;
  private sneakHeld = false;
  private breakHeld = false;
  private placeHeld = false;
  private breakTimer = 0;
  private breakCooldown = 0;
  private breakTargetKey = '';
  private placeCooldown = 0;
  private pointerLocked = false;
  private currentHit: RaycastHit | null = null;

  // Loop & perf
  private rafId = 0;
  private lastTime = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fps = 60;
  private hudEmitTimer = 0;
  private titleAngle = 0;
  private autosaveTimer = 0;
  private disposed = false;

  private readonly onHudUpdate: (snap: HudSnapshot) => void;
  private readonly onToast: (msg: string) => void;
  private readonly onPickup: (itemId: number, count: number) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onToast: (msg: string) => void,
    onPickup: (itemId: number, count: number) => void = () => {}
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onToast = onToast;
    this.onPickup = onPickup;

    this.atlas = buildTextureAtlas();

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.sortObjects = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x74beff);
    this.fog = new THREE.Fog(0x9bd3ff, 22, 58);
    this.scene.fog = this.fog;

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, aspect, 0.1, 165);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.heldGroup.position.set(0.42, -0.36, -0.62);
    this.camera.add(this.heldGroup);

    const atlasTex = new THREE.CanvasTexture(this.atlas.canvas);
    atlasTex.magFilter = THREE.NearestFilter;
    atlasTex.minFilter = THREE.NearestFilter;
    atlasTex.generateMipmaps = false;
    atlasTex.colorSpace = THREE.SRGBColorSpace;

    this.waterTex = new THREE.CanvasTexture(this.atlas.waterCanvas);
    this.waterTex.magFilter = THREE.NearestFilter;
    this.waterTex.minFilter = THREE.NearestFilter;
    this.waterTex.generateMipmaps = false;
    this.waterTex.wrapS = THREE.RepeatWrapping;
    this.waterTex.wrapT = THREE.RepeatWrapping;
    this.waterTex.colorSpace = THREE.SRGBColorSpace;

    const opaqueMat = new THREE.MeshLambertMaterial({
      map: atlasTex,
      vertexColors: true,
      alphaTest: 0.45,
      side: THREE.FrontSide,
    });

    const cutoutMat = new THREE.MeshLambertMaterial({
      map: atlasTex,
      vertexColors: true,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
    });

    const glassMat = new THREE.MeshLambertMaterial({
      map: atlasTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      side: THREE.FrontSide,
    });

    this.waterMat = new THREE.MeshLambertMaterial({
      map: atlasTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x6b7c54, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5d8, 1.08);
    this.sunLight.position.set(45, 70, 30);
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 150;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0015;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Pooled warm dynamic point lights for torches & glowstone
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xffb454, 0, 12, 1.6);
      this.torchLights.push(pl);
      this.scene.add(pl);
    }

    // Sun, Moon, Starfield, Clouds
    this.sunMesh = new THREE.Mesh(
      new THREE.BoxGeometry(7, 7, 7),
      new THREE.MeshBasicMaterial({ color: 0xffe885, fog: false })
    );
    this.scene.add(this.sunMesh);

    this.moonMesh = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 5.5, 5.5),
      new THREE.MeshBasicMaterial({ color: 0xe6ecff, fog: false })
    );
    this.scene.add(this.moonMesh);

    this.starField = this.createStars();
    this.scene.add(this.starField);

    this.cloudsGroup = this.createClouds();
    this.scene.add(this.cloudsGroup);

    // World, Particles, Weather, Entities
    this.world = new VoxelWorld(opaqueMat, cutoutMat, this.waterMat, glassMat, 'medium');
    this.scene.add(this.world.root);

    this.particles = new ParticleSystem();
    this.scene.add(this.particles.group);

    this.weather = new WeatherSystem();
    this.scene.add(this.weather.group);

    this.entities = new EntityManager();
    this.scene.add(this.entities.group);

    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.008, 1.008, 1.008));
    this.targetOutline = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x16221b, transparent: true, opacity: 0.78 })
    );
    this.targetOutline.visible = false;
    this.scene.add(this.targetOutline);

    this.crackMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.015, 1.015, 1.015),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })
    );
    this.crackMesh.visible = false;
    this.scene.add(this.crackMesh);

    // Load most recent world for live orbiting vista on title screen
    const lastId = getLastWorldId();
    const saved = lastId ? loadWorldData(lastId) : null;
    if (saved) {
      this.applySavedWorld(saved);
    } else {
      this.worldId = 'world_1';
      this.worldSettings = { ...DEFAULT_WORLD_SETTINGS };
      this.inventorySlots = createStarterInventory(false);
      this.world.generate(this.worldSettings.seed, this.worldSettings.worldSize);
      this.spawnPlayer();
    }

    this.applySettingsLive(false);
    this.rebuildHeldMesh();
    this.bindEvents();
    this.applyAtmosphere();

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private createStars(): THREE.Points {
    const count = 240;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(Math.random() * 0.85 + 0.12);
      const r = 95;
      pos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      pos[i * 3 + 1] = Math.cos(ph) * r;
      pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.15,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  private createClouds(): THREE.Group {
    const group = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      fog: true,
    });
    const geo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 16; i++) {
      const c = new THREE.Mesh(geo, cloudMat);
      c.scale.set(7 + (i % 4) * 3, 1.2, 5 + (i % 3) * 2.5);
      c.position.set((i * 19) % 130 - 20, 36 + (i % 3) * 2.2, (i * 29) % 130 - 20);
      group.add(c);
    }
    return group;
  }

  private applySavedWorld(saved: WorldSaveData): void {
    this.worldId = saved.id;
    this.worldSettings = { ...DEFAULT_WORLD_SETTINGS, ...saved.settings };
    this.world.generate(this.worldSettings.seed, this.worldSettings.worldSize, saved.diffs);
    this.player.x = saved.player.x;
    this.player.y = saved.player.y;
    this.player.z = saved.player.z;
    this.player.yaw = saved.player.yaw;
    this.player.pitch = saved.player.pitch;
    this.smoothYaw = saved.player.yaw;
    this.smoothPitch = saved.player.pitch;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.flying = isCreativeMode(this.worldSettings.gameMode) && Boolean(saved.player.flying);
    this.hp = saved.player.hp;
    this.maxHp = saved.player.maxHp;
    this.hunger = saved.player.hunger;
    this.maxHunger = saved.player.maxHunger;
    this.timeOfDay = typeof saved.timeOfDay === 'number' ? saved.timeOfDay : 0.24;
    this.selectedSlot = Math.max(0, Math.min(8, saved.selectedSlot || 0));
    this.inventorySlots =
      Array.isArray(saved.inventorySlots) && saved.inventorySlots.length === INVENTORY_SIZE
        ? saved.inventorySlots.map((s) => ({ itemId: s.itemId || 0, count: s.count || 0 }))
        : createStarterInventory(isCreativeMode(this.worldSettings.gameMode));
    this.furnace = saved.furnace ? { ...createEmptyFurnace(), ...saved.furnace } : createEmptyFurnace();
    this.chests = saved.chests && typeof saved.chests === 'object' ? { ...saved.chests } : {};
    resolvePlayerOverlap(this.player, (x, y, z) => this.world.getBlock(x, y, z), WORLD_HEIGHT);
    this.entities.spawnInitial(
      this.player.x,
      this.player.z,
      this.worldSettings.spawnAnimals,
      this.world.width,
      this.world.depth,
      (x, z) => this.world.findHighestSolid(x, z),
      SEA_LEVEL
    );
  }

  private spawnPlayer(): void {
    const sp = this.world.getSpawnPosition();
    this.player.x = sp.x;
    this.player.y = sp.y;
    this.player.z = sp.z;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = -0.35;
    this.player.pitch = -0.12;
    this.smoothYaw = this.player.yaw;
    this.smoothPitch = this.player.pitch;
    this.player.onGround = false;
    this.player.flying = false;
    this.hp = this.maxHp;
    this.hunger = this.maxHunger;
    resolvePlayerOverlap(this.player, (x, y, z) => this.world.getBlock(x, y, z), WORLD_HEIGHT);
  }

  // ---- World Lifecycle ----

  public startOrContinue(): void {
    this.sound.unlock();
    this.sound.playClick();
    this.setMode('playing');
  }

  public createNewWorld(cfg: {
    name: string;
    seedText: string;
    gameMode: WorldSettings['gameMode'];
    worldSize: WorldSettings['worldSize'];
    dayNightCycle: boolean;
    spawnEnemies: boolean;
    spawnAnimals: boolean;
    weather: WeatherMode;
  }): void {
    this.sound.unlock();
    this.sound.playClick();

    const cleanName = cfg.name.trim().slice(0, 26) || 'New World';
    const seed = cfg.seedText.trim()
      ? /^\d+$/.test(cfg.seedText.trim())
        ? Number(cfg.seedText.trim()) >>> 0
        : hashStringToSeed(cfg.seedText.trim())
      : Math.floor(Math.random() * 9999999);

    this.worldId = `w_${Date.now().toString(36)}`;
    this.worldSettings = {
      name: cleanName,
      seed,
      gameMode: cfg.gameMode,
      worldSize: cfg.worldSize,
      dayNightCycle: cfg.dayNightCycle,
      spawnEnemies: cfg.spawnEnemies,
      spawnAnimals: cfg.spawnAnimals,
      weather: cfg.weather,
    };
    this.inventorySlots = createStarterInventory(isCreativeMode(cfg.gameMode));
    this.selectedSlot = 0;
    this.furnace = createEmptyFurnace();
    this.chests = {};
    this.timeOfDay = 0.24;
    this.autoWeather = 'clear';
    this.weatherTimer = 0;
    this.damageFlash = 0;

    this.world.generate(seed, cfg.worldSize);
    this.spawnPlayer();
    this.entities.spawnInitial(
      this.player.x,
      this.player.z,
      cfg.spawnAnimals,
      this.world.width,
      this.world.depth,
      (x, z) => this.world.findHighestSolid(x, z),
      SEA_LEVEL
    );
    this.rebuildHeldMesh();
    this.saveCurrentWorld(false);
    this.setMode('playing');
    this.onToast(
      formatStr(t().toastCreated, {
        name: cleanName,
        mode: getModeLabel(cfg.gameMode).short,
      })
    );
  }

  public loadSavedWorldById(id: string): boolean {
    const saved = loadWorldData(id);
    if (!saved) {
      this.onToast(t().toastLoadFailed);
      return false;
    }
    this.sound.unlock();
    this.sound.playClick();
    this.applySavedWorld(saved);
    this.rebuildHeldMesh();
    this.setMode('playing');
    this.onToast(formatStr(t().toastLoaded, { name: saved.name }));
    return true;
  }

  public deleteSavedWorldById(id: string): void {
    this.sound.playClick();
    deleteWorldData(id);
    this.onToast(t().toastDeleted);
    this.emitHud();
  }

  public getSavedWorldsList(): SavedWorldMeta[] {
    return listSavedWorlds();
  }

  public saveCurrentWorld(showFeedback = true): boolean {
    const data: WorldSaveData = {
      version: 2,
      id: this.worldId,
      name: this.worldSettings.name,
      seed: this.worldSettings.seed,
      gameMode: this.worldSettings.gameMode,
      worldSize: this.worldSettings.worldSize,
      updatedAt: Date.now(),
      modifiedBlocks: this.world.diffs.size,
      settings: { ...this.worldSettings },
      player: {
        x: this.player.x,
        y: this.player.y,
        z: this.player.z,
        yaw: this.player.yaw,
        pitch: this.player.pitch,
        hp: this.hp,
        maxHp: this.maxHp,
        hunger: this.hunger,
        maxHunger: this.maxHunger,
        flying: this.player.flying,
      },
      timeOfDay: this.timeOfDay,
      selectedSlot: this.selectedSlot,
      inventorySlots: this.inventorySlots.map((s) => ({ ...s })),
      furnace: { ...this.furnace },
      chests: this.chests,
      diffs: this.world.serializeDiffs(),
    };
    const ok = saveWorldData(data);
    if (showFeedback) {
      this.onToast(
        ok
          ? formatStr(t().toastSaved, { name: this.worldSettings.name })
          : t().toastSaveFailed
      );
    }
    return ok;
  }

  // ---- Navigation & Modals ----

  public openSettings(from: ScreenMode = this.mode): void {
    this.sound.unlock();
    this.sound.playClick();
    this.returnMode = from === 'settings' ? 'playing' : from;
    this.setMode('settings');
  }

  public closeSettings(): void {
    this.sound.playClick();
    saveGameSettings(this.settings);
    this.setMode(this.returnMode);
  }

  public setMode(next: ScreenMode): void {
    const prev = this.mode;
    const isInvModal = (m: ScreenMode) =>
      m === 'inventory' || m === 'crafting' || m === 'furnace' || m === 'chest';
    if (!isInvModal(prev) && isInvModal(next)) {
      this.sound.playInventoryOpen();
    } else if (isInvModal(prev) && !isInvModal(next)) {
      this.sound.playInventoryClose();
    }
    this.mode = next;
    this.keys.clear();
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchJumpHeld = false;
    this.flyDownHeld = false;
    this.breakHeld = false;
    this.placeHeld = false;
    this.breakTimer = 0;
    if (next !== 'playing' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public handleBackButton(): boolean {
    if (this.mode === 'settings') {
      this.closeSettings();
      return true;
    }
    if (this.mode === 'create' || this.mode === 'worlds' || this.mode === 'multiplayer') {
      this.setMode('title');
      return true;
    }
    if (
      this.mode === 'inventory' ||
      this.mode === 'crafting' ||
      this.mode === 'furnace' ||
      this.mode === 'chest' ||
      this.mode === 'paused'
    ) {
      this.setMode('playing');
      return true;
    }
    if (this.mode === 'playing') {
      this.saveCurrentWorld(false);
      this.setMode('paused');
      return true;
    }
    return false;
  }

  // ---- Settings ----

  public updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    saveGameSettings(this.settings);
    this.applySettingsLive(true);
  }

  private applySettingsLive(emit: boolean): void {
    applyLanguageToDom(this.settings.language);
    this.sound.setVolumes(this.settings.soundVolume, this.settings.musicVolume);

    this.camera.fov = Math.max(60, Math.min(95, this.settings.fov));
    this.camera.updateProjectionMatrix();

    const perf = this.settings.performanceMode;
    const q = perf ? 'low' : this.settings.graphicsQuality;
    const maxDpr = q === 'low' ? 1.0 : q === 'balanced' ? 1.4 : 1.75;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));

    const shadowsOn = q !== 'low' && !perf;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;
    this.world.setShadowsEnabled(shadowsOn);

    if (emit) this.emitHud();
  }

  public toggleMute(): void {
    this.sound.setMuted(!this.sound.muted);
    this.emitHud();
  }

  // ---- Inventory, Crafting, Furnace, Chest ----

  public selectSlot(index: number): void {
    if (index < 0 || index > 8) return;
    this.sound.unlock();
    this.sound.playSelect();
    if (this.selectedSlot !== index) {
      this.selectedSlot = index;
      this.rebuildHeldMesh();
    }
    this.emitHud();
  }

  public swapInventorySlots(from: number, to: number): void {
    if (from === to || from < 0 || to < 0 || from >= INVENTORY_SIZE || to >= INVENTORY_SIZE) return;
    const a = this.inventorySlots[from];
    const b = this.inventorySlots[to];
    if (a.itemId === 0) return;

    const def = ITEM_DEFS[a.itemId];
    if (def && b.itemId === a.itemId && def.maxStack > 1) {
      const space = def.maxStack - b.count;
      if (space > 0) {
        const move = Math.min(space, a.count);
        b.count += move;
        a.count -= move;
        if (a.count <= 0) {
          a.itemId = 0;
          a.count = 0;
        }
        this.sound.playSelect();
        this.rebuildHeldMesh();
        this.emitHud();
        return;
      }
    }

    this.inventorySlots[from] = { ...b };
    this.inventorySlots[to] = { ...a };
    this.sound.playSelect();
    this.rebuildHeldMesh();
    this.emitHud();
  }

  public giveCreativeItem(itemId: number): void {
    const def = ITEM_DEFS[itemId];
    if (!def) return;
    const qty = def.maxStack > 1 ? 64 : 1;
    // Place in selected hotbar slot if empty or swap cleanly
    const cur = this.inventorySlots[this.selectedSlot];
    if (cur.itemId === 0 || cur.itemId === itemId) {
      this.inventorySlots[this.selectedSlot] = { itemId, count: qty };
    } else {
      addItemToInventory(this.inventorySlots, itemId, qty);
    }
    this.sound.playPickup();
    this.onPickup(itemId, qty);
    this.rebuildHeldMesh();
    this.emitHud();
  }

  public craftRecipeById(recipeId: string): boolean {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    if (!craftRecipe(recipe, this.inventorySlots)) {
      this.onToast(t().toastMissingIngredients);
      return false;
    }
    this.sound.playCraft();
    this.onPickup(recipe.outId, recipe.outCount);
    this.rebuildHeldMesh();
    this.emitHud();
    return true;
  }

  public loadFurnaceInput(slotIdx: number): void {
    const slot = this.inventorySlots[slotIdx];
    if (!slot || slot.itemId === 0) return;
    if (!findSmeltingRecipe(slot.itemId)) {
      this.onToast(t().toastCannotSmelt);
      return;
    }
    if (this.furnace.inputId !== 0 && this.furnace.inputId !== slot.itemId) {
      addItemToInventory(this.inventorySlots, this.furnace.inputId, this.furnace.inputCount);
      this.furnace.inputId = 0;
      this.furnace.inputCount = 0;
    }
    const move = Math.min(slot.count, 64 - this.furnace.inputCount);
    if (move <= 0) return;
    this.furnace.inputId = slot.itemId;
    this.furnace.inputCount += move;
    slot.count -= move;
    if (slot.count <= 0) slot.itemId = 0;
    this.sound.playClick();
    this.rebuildHeldMesh();
    this.emitHud();
  }

  public loadFurnaceFuel(slotIdx: number): void {
    const slot = this.inventorySlots[slotIdx];
    if (!slot || slot.itemId === 0) return;
    if (!isFuelItem(slot.itemId)) {
      this.onToast(t().toastNotFuel);
      return;
    }
    if (this.furnace.fuelId !== 0 && this.furnace.fuelId !== slot.itemId) {
      addItemToInventory(this.inventorySlots, this.furnace.fuelId, this.furnace.fuelCount);
      this.furnace.fuelId = 0;
      this.furnace.fuelCount = 0;
    }
    const move = Math.min(slot.count, 64 - this.furnace.fuelCount);
    if (move <= 0) return;
    this.furnace.fuelId = slot.itemId;
    this.furnace.fuelCount += move;
    slot.count -= move;
    if (slot.count <= 0) slot.itemId = 0;
    this.sound.playClick();
    this.rebuildHeldMesh();
    this.emitHud();
  }

  public takeFurnaceOutput(): void {
    if (this.furnace.outputId === 0 || this.furnace.outputCount <= 0) return;
    const rem = addItemToInventory(this.inventorySlots, this.furnace.outputId, this.furnace.outputCount);
    const taken = this.furnace.outputCount - rem;
    if (taken > 0) {
      this.sound.playPickup();
      this.onPickup(this.furnace.outputId, taken);
    }
    this.furnace.outputCount = rem;
    if (rem <= 0) this.furnace.outputId = 0;
    this.rebuildHeldMesh();
    this.emitHud();
  }

  private getOrCreateChest(key: string): InventorySlot[] {
    if (!this.chests[key] || this.chests[key].length !== CHEST_SIZE) {
      this.chests[key] = createEmptyInventory().slice(0, CHEST_SIZE);
    }
    return this.chests[key];
  }

  public transferToChest(playerSlotIdx: number): void {
    if (!this.activeChestKey) return;
    const slot = this.inventorySlots[playerSlotIdx];
    if (!slot || slot.itemId === 0) return;
    const chest = this.getOrCreateChest(this.activeChestKey);
    const rem = addItemToInventory(chest, slot.itemId, slot.count);
    slot.count = rem;
    if (rem <= 0) slot.itemId = 0;
    this.sound.playClick();
    this.rebuildHeldMesh();
    this.emitHud();
  }

  public transferFromChest(chestSlotIdx: number): void {
    if (!this.activeChestKey) return;
    const chest = this.getOrCreateChest(this.activeChestKey);
    const slot = chest[chestSlotIdx];
    if (!slot || slot.itemId === 0) return;
    const rem = addItemToInventory(this.inventorySlots, slot.itemId, slot.count);
    const taken = slot.count - rem;
    if (taken > 0) {
      this.sound.playPickup();
      this.onPickup(slot.itemId, taken);
    }
    slot.count = rem;
    if (rem <= 0) slot.itemId = 0;
    this.rebuildHeldMesh();
    this.emitHud();
  }

  // ---- Input Controls ----

  public setTouchMove(nx: number, ny: number): void {
    this.touchMove.x = nx;
    this.touchMove.y = ny;
  }

  public setTouchJump(held: boolean): void {
    this.sound.unlock();
    if (held && !this.touchJumpHeld) {
      const now = performance.now();
      if (isCreativeMode(this.worldSettings.gameMode) && now - this.lastJumpTapMs < 290) {
        this.toggleFlying();
        this.lastJumpTapMs = 0;
      } else {
        this.lastJumpTapMs = now;
      }
      this.player.jumpBuffer = 0.14;
    }
    this.touchJumpHeld = held;
  }

  public setFlyDown(held: boolean): void {
    this.flyDownHeld = held;
  }

  public toggleFlying(): void {
    if (!isCreativeMode(this.worldSettings.gameMode)) return;
    this.player.flying = !this.player.flying;
    this.player.vy = 0;
    this.sound.playClick();
    this.onToast(this.player.flying ? t().toastFlightOn : t().toastFlightOff);
    this.emitHud();
  }

  public toggleSneak(): void {
    this.sneakHeld = !this.sneakHeld;
    this.sound.playClick();
    this.onToast(this.sneakHeld ? t().toastSneakOn : t().toastSneakOff);
    this.emitHud();
  }

  public setSneakHeld(held: boolean): void {
    this.sneakHeld = held;
  }

  public triggerAttack(): void {
    if (this.mode !== 'playing') return;
    this.sound.unlock();
    this.refreshRaycast();
    this.heldSwing = 1.0;
    this.sound.playSwordSwing();
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const heldId = this.inventorySlots[this.selectedSlot]?.itemId || 0;
    const isDiamond = heldId === ItemId.DiamondSword;
    this.particles.spawnSwordSlash(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      lookDir.x,
      lookDir.y,
      lookDir.z,
      isDiamond ? 0x67f5ff : 0xfff5e0
    );
    this.tryAttackMob();
  }

  public triggerUseItem(): void {
    if (this.mode !== 'playing') return;
    this.sound.unlock();
    this.refreshRaycast();
    const used = this.tryUseOrPlace(true);
    if (!used) {
      this.onToast(t().toastNothingToUse);
    }
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.mode !== 'playing') return;
    const scale = 0.0044 * this.settings.sensitivity;
    const signY = this.settings.invertCamera ? -1 : 1;
    this.player.yaw -= dx * scale;
    this.player.pitch = Math.max(-1.5, Math.min(1.5, this.player.pitch - dy * scale * signY));
  }

  public setBreakHeld(held: boolean): void {
    this.sound.unlock();
    this.breakHeld = held;
    if (held) {
      this.refreshRaycast();
      if (this.tryAttackMob()) {
        this.breakCooldown = 0.3;
        return;
      }
      this.tryBreakInstant();
      this.breakCooldown = 0.25;
    } else {
      this.breakTimer = 0;
      this.breakCooldown = 0;
    }
  }

  public setPlaceHeld(held: boolean): void {
    this.sound.unlock();
    this.placeHeld = held;
    if (held) {
      this.refreshRaycast();
      this.tryUseOrPlace(false);
      this.placeCooldown = 0.24;
    }
  }

  // ---- Gameplay Helpers ----

  private rebuildHeldMesh(): void {
    if (this.heldMesh) {
      this.heldMesh.geometry.dispose();
      (this.heldMesh.material as THREE.Material).dispose();
      this.heldGroup.remove(this.heldMesh);
      this.heldMesh = null;
    }
    const slot = this.inventorySlots[this.selectedSlot];
    if (!slot || slot.itemId === 0) return;
    const item = ITEM_DEFS[slot.itemId];
    if (!item) return;

    if (item.isBlock && item.blockId !== undefined) {
      const def = BLOCK_DEFS[item.blockId];
      const geo = def.isTorch
        ? new THREE.BoxGeometry(0.08, 0.34, 0.08)
        : new THREE.BoxGeometry(0.24, 0.24, 0.24);
      const mat = new THREE.MeshLambertMaterial({
        color: def.particleColor,
        transparent: item.blockId === BlockId.Water || item.blockId === BlockId.Glass || item.blockId === BlockId.Ice,
        opacity: item.blockId === BlockId.Water ? 0.78 : item.blockId === BlockId.Glass ? 0.65 : 1,
      });
      this.heldMesh = new THREE.Mesh(geo, mat);
      this.heldMesh.rotation.set(0.18, -0.58, 0.08);
      this.heldGroup.add(this.heldMesh);
    } else {
      const isTool = Boolean(item.toolKind && item.toolKind !== 'none');
      const geo = isTool
        ? new THREE.BoxGeometry(0.06, 0.42, 0.14)
        : new THREE.BoxGeometry(0.18, 0.18, 0.08);
      const mat = new THREE.MeshLambertMaterial({ color: item.tint || '#ccc' });
      this.heldMesh = new THREE.Mesh(geo, mat);
      this.heldMesh.rotation.set(0.28, -0.45, 0.22);
      this.heldGroup.add(this.heldMesh);
    }
  }

  private refreshRaycast(): void {
    this.camera.position.set(this.player.x, this.player.y + PLAYER_EYE_HEIGHT, this.player.z);
    this.camera.rotation.set(this.player.pitch, this.player.yaw, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.currentHit = voxelRaycast(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      lookDir.x,
      lookDir.y,
      lookDir.z,
      5.8,
      (x, y, z) => this.world.getBlock(x, y, z)
    );
  }

  private tryAttackMob(): boolean {
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const heldId = this.inventorySlots[this.selectedSlot]?.itemId || 0;
    const dmg = getAttackDamage(heldId);
    const res = this.entities.raycastAndHit(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      lookDir.x,
      lookDir.y,
      lookDir.z,
      4.4,
      dmg
    );
    if (!res) return false;
    this.heldSwing = 1.0;
    this.sound.playSwordSwing();
    this.sound.playHit();
    this.particles.spawnSwordSlash(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      lookDir.x,
      lookDir.y,
      lookDir.z,
      heldId === ItemId.DiamondSword ? 0x67f5ff : 0xffe8c2
    );
    this.particles.spawnBlockBurst(
      Math.floor(res.mob.x),
      Math.floor(res.mob.y + 0.5),
      Math.floor(res.mob.z),
      BlockId.WoolRed,
      res.killed ? 12 : 5
    );
    if (res.killed) {
      for (const drop of res.drops) {
        addItemToInventory(this.inventorySlots, drop.itemId, drop.count);
        this.sound.playPickup();
        this.particles.spawnPickupSparkles(res.mob.x, res.mob.y + 0.5, res.mob.z, 0x7ef79c, 8);
        this.onPickup(drop.itemId, drop.count);
      }
      this.emitHud();
    }
    return true;
  }

  private tryBreakInstant(): void {
    const hit = this.currentHit;
    if (!hit) return;
    const def = BLOCK_DEFS[hit.blockId];
    if (!def || !def.breakable) return;
    const heldId = this.inventorySlots[this.selectedSlot]?.itemId || 0;
    const mult = getMiningMultiplier(heldId, hit.blockId);
    const isInstant = isCreativeMode(this.worldSettings.gameMode) || def.hardness / mult <= 0.45;
    if (isInstant) {
      this.executeBreakBlock(hit);
      this.breakTimer = 0;
    }
  }

  private executeBreakBlock(hit: RaycastHit): void {
    const oldId = hit.blockId;
    if (!this.world.setBlock(hit.x, hit.y, hit.z, BlockId.Air, true)) return;
    this.sound.playBreak(oldId);
    this.particles.spawnBlockBurst(hit.x, hit.y, hit.z, oldId, 11);
    this.particles.spawnItemDropAnim(hit.x, hit.y, hit.z, oldId);
    this.heldSwing = 1.0;

    if (!isCreativeMode(this.worldSettings.gameMode)) {
      const def = BLOCK_DEFS[oldId];
      const dropId = def?.dropItemId ?? oldId;
      addItemToInventory(this.inventorySlots, dropId, 1);
      this.sound.playPickup();
      this.particles.spawnPickupSparkles(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 0x7ef79c, 6);
      this.onPickup(dropId, 1);
      this.hunger = Math.max(0, this.hunger - 0.08);
    }

    this.refreshRaycast();
    this.emitHud();
  }

  private tryUseOrPlace(useOnly = false): boolean {
    const hit = this.currentHit;
    const slot = this.inventorySlots[this.selectedSlot];
    const item = slot && slot.itemId > 0 ? ITEM_DEFS[slot.itemId] : undefined;

    // 1. Interact with targeted utility block (Crafting Table / Furnace / Chest)
    if (hit) {
      const tDef = BLOCK_DEFS[hit.blockId];
      if (tDef?.interactable === 'crafting_table') {
        this.sound.playClick();
        this.setMode('crafting');
        return true;
      }
      if (tDef?.interactable === 'furnace') {
        this.sound.playClick();
        this.setMode('furnace');
        return true;
      }
      if (tDef?.interactable === 'chest') {
        this.sound.playClick();
        this.activeChestKey = `${hit.x},${hit.y},${hit.z}`;
        this.getOrCreateChest(this.activeChestKey);
        this.setMode('chest');
        return true;
      }
    }

    // 2. Eat food items in Survival
    if (item && (item.hungerRestore || item.healthRestore)) {
      if (isCreativeMode(this.worldSettings.gameMode) || this.hunger < this.maxHunger || this.hp < this.maxHp) {
        this.hunger = Math.min(this.maxHunger, this.hunger + (item.hungerRestore ?? 0));
        this.hp = Math.min(this.maxHp, this.hp + (item.healthRestore ?? 0));
        if (!isCreativeMode(this.worldSettings.gameMode)) {
          slot.count--;
          if (slot.count <= 0) slot.itemId = 0;
        }
        this.sound.playEat();
        this.heldSwing = 1.0;
        const loc = getItemLocalized(item.id, item.name, item.description);
        this.particles.spawnPickupSparkles(this.player.x, this.player.y + 1.0, this.player.z, 0xffd166, 7);
        this.onToast(formatStr(t().toastAte, { item: loc.name }));
        this.rebuildHeldMesh();
        this.emitHud();
        return true;
      }
    }

    // 3. Bucket scoop / Water bucket pour
    if (item?.id === ItemId.Bucket) {
      const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      for (let d = 0.8; d <= 4.8; d += 0.3) {
        const bx = Math.floor(this.camera.position.x + lookDir.x * d);
        const by = Math.floor(this.camera.position.y + lookDir.y * d);
        const bz = Math.floor(this.camera.position.z + lookDir.z * d);
        if (this.world.getBlock(bx, by, bz) === BlockId.Water) {
          this.world.setBlock(bx, by, bz, BlockId.Air, true);
          slot.itemId = ItemId.WaterBucket;
          slot.count = 1;
          this.sound.playSplash();
          this.particles.spawnWaterSplash(bx + 0.5, by + 0.8, bz + 0.5, 10);
          this.rebuildHeldMesh();
          this.emitHud();
          return true;
        }
      }
      return false;
    }
    if (item?.id === ItemId.WaterBucket && hit) {
      if (this.world.inBounds(hit.px, hit.py, hit.pz)) {
        this.world.setBlock(hit.px, hit.py, hit.pz, BlockId.Water, true);
        if (!isCreativeMode(this.worldSettings.gameMode)) {
          slot.itemId = ItemId.Bucket;
          slot.count = 1;
        }
        this.sound.playSplash();
        this.particles.spawnWaterSplash(hit.px + 0.5, hit.py + 0.8, hit.pz + 0.5, 10);
        this.rebuildHeldMesh();
        this.emitHud();
        return true;
      }
    }

    if (useOnly) return false;

    // 4. Place held block
    if (!hit || !item || !item.isBlock || item.blockId === undefined) return false;
    const blockId = item.blockId;
    const def = BLOCK_DEFS[blockId];
    if (!def || !def.placeable) return false;

    if (!this.world.inBounds(hit.px, hit.py, hit.pz)) return false;
    const existing = this.world.getBlock(hit.px, hit.py, hit.pz);
    if (existing !== BlockId.Air && existing !== BlockId.Water) return false;

    const creative = isCreativeMode(this.worldSettings.gameMode);
    if (!creative && slot.count <= 0) {
      this.onToast(formatStr(t().toastOutOf, { item: getBlockName(def.id, def.name) }));
      return false;
    }

    if (isBlockSolid(blockId) && blockOverlapsPlayer(hit.px, hit.py, hit.pz, this.player)) {
      this.onToast(t().toastBlockedPlayer);
      return false;
    }

    if (!this.world.setBlock(hit.px, hit.py, hit.pz, blockId, true)) return false;
    this.sound.playPlace(blockId);
    this.particles.spawnPlacePop(hit.px, hit.py, hit.pz, def.particleColor);
    this.heldSwing = 1.0;

    if (!creative) {
      slot.count = Math.max(0, slot.count - 1);
      if (slot.count <= 0) {
        slot.itemId = 0;
        this.rebuildHeldMesh();
      }
    }
    this.refreshRaycast();
    this.emitHud();
    return true;
  }

  private damagePlayer(amount: number, fromX?: number, fromZ?: number): void {
    if (isCreativeMode(this.worldSettings.gameMode) || amount <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.damageFlash = 1.0;
    this.sound.playHurt();

    if (fromX !== undefined && fromZ !== undefined) {
      const dx = this.player.x - fromX;
      const dz = this.player.z - fromZ;
      const len = Math.max(0.1, Math.hypot(dx, dz));
      this.player.vx += (dx / len) * 5.2;
      this.player.vz += (dz / len) * 5.2;
      this.player.vy = 3.5;
    }

    if (this.hp <= 0) {
      this.onToast(t().toastRespawn);
      this.spawnPlayer();
    }
    this.emitHud();
  }

  // ---- Sky, Atmosphere, Weather, Dynamic Torch Lights ----

  private applyAtmosphere(): { nightFactor: number } {
    const angle = this.timeOfDay * Math.PI * 2;
    const elev = Math.sin(angle);
    const cx = this.player.x;
    const cz = this.player.z;

    const sunX = cx + Math.cos(angle) * 68;
    const sunY = 18 + elev * 58;
    const sunZ = cz + Math.sin(angle * 0.5) * 28;
    this.sunMesh.position.set(sunX, sunY, sunZ);
    this.moonMesh.position.set(cx - Math.cos(angle) * 68, 18 - elev * 58, cz - Math.sin(angle * 0.5) * 28);

    this.sunLight.position.set(cx + Math.cos(angle) * 42, Math.max(14, 18 + elev * 46), cz + 26);
    this.sunLight.target.position.set(cx, 14, cz);
    this.sunLight.target.updateMatrixWorld();

    const dayColor = new THREE.Color(0x74beff);
    const sunriseColor = new THREE.Color(0xff9b6a);
    const rainColor = new THREE.Color(0x6e7f91);
    const nightColor = new THREE.Color(0x101830);
    const sky = new THREE.Color();

    let nightFactor = 0;
    if (elev > 0.24) {
      sky.copy(dayColor);
      this.sunLight.intensity = 1.12;
      this.hemiLight.intensity = 0.92;
      this.hemiLight.color.setHex(0xe2f5ff);
      this.hemiLight.groundColor.setHex(0x6d7d52);
      nightFactor = 0;
    } else if (elev > -0.14) {
      const t = (elev + 0.14) / 0.38; // 0 = dusk/dawn, 1 = morning/afternoon
      sky.copy(sunriseColor).lerp(dayColor, t * 0.72);
      if (t < 0.35) sky.lerp(nightColor, (0.35 - t) * 2.1);
      this.sunLight.intensity = 0.42 + t * 0.65;
      this.hemiLight.intensity = 0.52 + t * 0.36;
      this.hemiLight.color.setHex(0xffcca0);
      this.hemiLight.groundColor.setHex(0x4b4a3f);
      nightFactor = Math.max(0, 1 - t * 1.4);
    } else {
      sky.copy(nightColor);
      this.sunLight.intensity = 0.22;
      this.hemiLight.intensity = 0.38;
      this.hemiLight.color.setHex(0x6482c4);
      this.hemiLight.groundColor.setHex(0x1b2232);
      nightFactor = 1.0;
    }

    if (this.activeWeather === 'rain') {
      sky.lerp(rainColor, 0.52);
      this.sunLight.intensity *= 0.62;
    } else if (this.activeWeather === 'snow') {
      sky.lerp(new THREE.Color(0xc8d8e8), 0.45);
      this.sunLight.intensity *= 0.78;
    }

    this.starField.position.set(cx, 12, cz);
    (this.starField.material as THREE.PointsMaterial).opacity =
      this.activeWeather === 'clear' ? Math.max(0, (nightFactor - 0.25) * 1.25) : 0;

    this.scene.background = sky;
    this.fog.color.copy(sky);

    if (this.player.headInWater && this.mode === 'playing') {
      this.fog.color.setHex(0x1e6ea8);
      this.fog.near = 2;
      this.fog.far = 16;
    } else {
      const distBlocks = this.settings.renderDistance * 16;
      const mult = this.settings.performanceMode
        ? 0.58
        : QUALITY_FOG_OFFSET[this.settings.graphicsQuality];
      const far = Math.max(26, distBlocks * mult);
      this.fog.near = far * 0.42;
      this.fog.far = far;
    }

    return { nightFactor };
  }

  private updateTorchLights(dt: number): void {
    const nearby = this.world.getLightSourcesNear(this.player.x, this.player.y, this.player.z, 3);
    const flicker = 0.9 + Math.sin(performance.now() * 0.011) * 0.1 + (Math.random() - 0.5) * 0.05;
    for (let i = 0; i < this.torchLights.length; i++) {
      const pl = this.torchLights[i];
      const src = nearby[i];
      if (src) {
        pl.position.set(src.x, src.y, src.z);
        pl.intensity = (src.isTorch ? 1.85 : 1.5) * flicker;
        pl.color.setHex(src.isTorch ? 0xffae4a : 0xffdf80);
      } else {
        pl.intensity = 0;
      }
    }
    this.particles.spawnTorchSparks(
      nearby.filter((s) => s.isTorch),
      dt
    );
  }

  // ---- Main Frame Loop ----

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.45) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    // Drift clouds gently
    for (const child of this.cloudsGroup.children) {
      child.position.x += dt * 0.85;
      if (child.position.x > this.world.width + 24) child.position.x = -24;
    }

    // Step furnace even when modal is closed
    if (this.mode === 'playing' || this.mode === 'furnace' || this.mode === 'inventory') {
      if (stepFurnace(this.furnace, dt)) {
        this.sound.playCraft();
      }
    }

    if (this.worldSettings.dayNightCycle && this.mode === 'playing') {
      this.timeOfDay = (this.timeOfDay + dt * 0.0042) % 1;
    }

    // Resolve weather mode
    if (this.worldSettings.weather === 'auto') {
      this.weatherTimer += dt;
      if (this.weatherTimer > 55) {
        this.weatherTimer = 0;
        const r = Math.random();
        this.autoWeather = r < 0.62 ? 'clear' : r < 0.85 ? 'rain' : 'snow';
      }
      this.activeWeather = this.autoWeather;
    } else {
      this.activeWeather = this.worldSettings.weather;
    }

    let nightFactor = 0;
    if (this.mode === 'title' || this.mode === 'create' || this.mode === 'worlds') {
      this.titleAngle += dt * 0.13;
      const cx = this.world.width * 0.5;
      const cz = this.world.depth * 0.5;
      this.camera.position.set(
        cx + Math.cos(this.titleAngle) * 20,
        26 + Math.sin(this.titleAngle * 1.4) * 2.5,
        cz + Math.sin(this.titleAngle) * 20
      );
      this.camera.lookAt(cx, 15.5, cz);
      this.heldGroup.visible = false;
      this.targetOutline.visible = false;
      this.crackMesh.visible = false;
      nightFactor = this.applyAtmosphere().nightFactor;
      this.world.updateChunkVisibility(cx, cz, 5);
    } else if (this.mode === 'playing') {
      nightFactor = this.updatePlaying(dt);
    } else {
      nightFactor = this.applyAtmosphere().nightFactor;
    }

    this.sound.updateEnvironment(
      nightFactor,
      this.activeWeather === 'rain' && this.mode === 'playing',
      this.mode === 'playing',
      this.player.inWater
    );
    if (this.mode === 'playing') {
      this.particles.spawnAmbientMotes(
        this.player.x,
        this.player.y,
        this.player.z,
        dt,
        nightFactor > 0.55
      );
      const heldId = this.inventorySlots[this.selectedSlot]?.itemId || 0;
      if (
        heldId === ItemId.DiamondSword ||
        heldId === ItemId.DiamondPickaxe ||
        heldId === BlockId.Glowstone
      ) {
        this.particles.spawnEnchantGlow(this.player.x, this.player.y, this.player.z, dt);
      }
    }
    this.weather.update(dt, this.player.x, this.player.y, this.player.z, this.mode === 'playing' ? this.activeWeather : 'clear');
    this.updateTorchLights(dt);
    this.world.rebuildDirtyChunks(3);
    this.particles.update(dt);

    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    }

    this.waterMat.opacity = 0.69 + Math.sin(now * 0.002) * 0.05;
    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  };

  private updatePlaying(dt: number): number {
    let forward = this.touchMove.y;
    let strafe = this.touchMove.x;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

    const jumpHeld = this.touchJumpHeld || this.keys.has('Space');
    const flyDown = this.flyDownHeld || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const sneak = this.sneakHeld || this.keys.has('ControlLeft') || (!this.player.flying && this.keys.has('ShiftLeft'));

    const phys = stepPlayerPhysics(
      this.player,
      { forward, strafe, jumpHeld, flyDown, sneak },
      dt,
      (x, y, z) => this.world.getBlock(x, y, z),
      { width: this.world.width, depth: this.world.depth, height: WORLD_HEIGHT }
    );

    if (phys.jumped) {
      this.sound.playJump();
      const belowId = this.world.getBlock(Math.floor(this.player.x), Math.floor(this.player.y - 0.15), Math.floor(this.player.z));
      this.particles.spawnJumpDust(this.player.x, this.player.y, this.player.z, BLOCK_DEFS[belowId]?.particleColor ?? 0xd8dfd5);
    }
    if (phys.stepped) this.sound.playStep(phys.stepBlockId);
    if (phys.enteredWater) {
      this.sound.playSplash();
      this.particles.spawnWaterSplash(this.player.x, this.player.y + 0.5, this.player.z, 12);
    }
    if (phys.landed) {
      this.sound.playLand(phys.fallSpeed);
      const belowId = this.world.getBlock(Math.floor(this.player.x), Math.floor(this.player.y - 0.15), Math.floor(this.player.z));
      this.particles.spawnLandDust(
        this.player.x,
        this.player.y,
        this.player.z,
        phys.fallSpeed,
        BLOCK_DEFS[belowId]?.particleColor ?? 0xc9b99f
      );
      if (phys.fallSpeed > 11.5) {
        const fallDmg = Math.max(1, Math.floor((phys.fallSpeed - 10.5) * 0.9));
        this.damagePlayer(fallDmg);
      }
    }

    // Survival hunger & regen
    if (!isCreativeMode(this.worldSettings.gameMode)) {
      const moving = Math.hypot(this.player.vx, this.player.vz) > 0.8;
      this.hungerTimer += dt * (moving ? 1.45 : 0.45);
      if (this.hungerTimer >= 16) {
        this.hungerTimer = 0;
        this.hunger = Math.max(0, this.hunger - 1);
      }
      if (this.hunger >= 14 && this.hp < this.maxHp) {
        this.regenTimer += dt;
        if (this.regenTimer >= 4.0) {
          this.regenTimer = 0;
          this.hp = Math.min(this.maxHp, this.hp + 1);
        }
      } else if (this.hunger <= 0) {
        this.starveTimer += dt;
        if (this.starveTimer >= 3.5) {
          this.starveTimer = 0;
          this.damagePlayer(1);
        }
      }
    }

    // Smooth camera orientation damping for comfortable mobile dragging
    const camLerp = Math.min(1, dt * 26);
    this.smoothYaw += (this.player.yaw - this.smoothYaw) * camLerp;
    this.smoothPitch += (this.player.pitch - this.smoothPitch) * camLerp;

    const crouchOffset = sneak && !this.player.flying ? -0.28 : 0;
    const bobOffset = this.player.flying ? 0 : Math.sin(this.player.bobPhase * 2) * (sneak ? 0.02 : 0.042);
    this.camera.position.set(this.player.x, this.player.y + PLAYER_EYE_HEIGHT + crouchOffset + bobOffset, this.player.z);
    this.camera.rotation.set(this.smoothPitch, this.smoothYaw, 0, 'YXZ');

    // Held swing animation
    this.heldGroup.visible = true;
    this.heldSwing = Math.max(0, this.heldSwing - dt * 5.2);
    const swing = Math.sin(this.heldSwing * Math.PI);
    this.heldGroup.position.set(
      0.42 - swing * 0.14,
      -0.35 - swing * 0.06 + bobOffset * 0.35,
      -0.62 - swing * 0.12
    );
    this.heldGroup.rotation.set(-swing * 0.55, swing * 0.25, 0);

    // Center crosshair raycast
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.currentHit = voxelRaycast(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      lookDir.x,
      lookDir.y,
      lookDir.z,
      5.8,
      (x, y, z) => this.world.getBlock(x, y, z)
    );

    if (this.currentHit) {
      this.targetOutline.visible = true;
      this.targetOutline.position.set(
        this.currentHit.x + 0.5,
        this.currentHit.y + 0.5,
        this.currentHit.z + 0.5
      );
    } else {
      this.targetOutline.visible = false;
    }

    // Hold-to-break with tool speed multiplier
    if (this.breakCooldown > 0) this.breakCooldown = Math.max(0, this.breakCooldown - dt);
    if (this.breakHeld && this.breakCooldown <= 0 && this.currentHit) {
      const def = BLOCK_DEFS[this.currentHit.blockId];
      const key = `${this.currentHit.x},${this.currentHit.y},${this.currentHit.z}`;
      if (key !== this.breakTargetKey) {
        this.breakTargetKey = key;
        this.breakTimer = 0;
      }
      if (def && def.breakable) {
        const heldId = this.inventorySlots[this.selectedSlot]?.itemId || 0;
        const speed = getMiningMultiplier(heldId, this.currentHit.blockId);
        const effHardness = isCreativeMode(this.worldSettings.gameMode) ? 0.08 : def.hardness / speed;
        this.breakTimer += dt;
        const pct = Math.min(1, this.breakTimer / Math.max(0.05, effHardness));
        this.crackMesh.visible = true;
        this.crackMesh.position.set(
          this.currentHit.x + 0.5,
          this.currentHit.y + 0.5,
          this.currentHit.z + 0.5
        );
        (this.crackMesh.material as THREE.MeshBasicMaterial).opacity = pct * 0.42;
        if (this.breakTimer >= effHardness) {
          this.executeBreakBlock(this.currentHit);
          this.breakTimer = 0;
          this.breakCooldown = 0.14;
        }
      }
    } else {
      this.crackMesh.visible = false;
      if (!this.breakHeld) this.breakTimer = 0;
    }

    if (this.placeHeld) {
      this.placeCooldown -= dt;
      if (this.placeCooldown <= 0) {
        this.tryUseOrPlace();
        this.placeCooldown = 0.24;
      }
    }

    const { nightFactor } = this.applyAtmosphere();

    // Update entities & melee danger
    const mobRes = this.entities.update(
      dt,
      this.player.x,
      this.player.y,
      this.player.z,
      this.worldSettings.gameMode,
      this.worldSettings.spawnAnimals,
      this.worldSettings.spawnEnemies,
      nightFactor,
      this.world.width,
      this.world.depth,
      (x, y, z) => this.world.getBlock(x, y, z),
      (x, z) => this.world.findHighestSolid(x, z),
      SEA_LEVEL
    );
    if (mobRes.playerDamage > 0) {
      this.damagePlayer(mobRes.playerDamage, mobRes.attackerX, mobRes.attackerZ);
    }

    const radius = this.settings.performanceMode ? Math.min(3, this.settings.renderDistance) : this.settings.renderDistance;
    this.world.updateChunkVisibility(this.player.x, this.player.z, radius + 0.5);

    this.autosaveTimer += dt;
    if (this.autosaveTimer >= 30) {
      this.autosaveTimer = 0;
      this.saveCurrentWorld(false);
    }
    return nightFactor;
  }

  public refreshHud(): void {
    this.emitHud();
  }

  private emitHud(): void {
    const def = this.currentHit ? BLOCK_DEFS[this.currentHit.blockId] : null;
    const heldId = this.inventorySlots[this.selectedSlot]?.itemId || 0;
    const effHardness = def
      ? isCreativeMode(this.worldSettings.gameMode)
        ? 0.08
        : def.hardness / getMiningMultiplier(heldId, def.id)
      : 1;
    const breakProgress =
      this.breakHeld && this.currentHit && def ? Math.min(1, this.breakTimer / Math.max(0.05, effHardness)) : 0;

    this.onHudUpdate({
      mode: this.mode,
      fps: this.fps,
      x: Math.floor(this.player.x),
      y: Math.floor(this.player.y),
      z: Math.floor(this.player.z),
      worldName: this.worldSettings.name,
      seed: this.worldSettings.seed,
      worldSettings: { ...this.worldSettings },
      settings: { ...this.settings },
      modifiedBlocks: this.world.diffs.size,
      selectedSlot: this.selectedSlot,
      inventorySlots: this.inventorySlots,
      furnace: { ...this.furnace },
      activeChestSlots: this.activeChestKey ? this.getOrCreateChest(this.activeChestKey) : [],
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      hunger: Math.ceil(this.hunger),
      maxHunger: this.maxHunger,
      flying: this.player.flying,
      sneaking: this.sneakHeld,
      isCreative: isCreativeMode(this.worldSettings.gameMode),
      headInWater: this.player.headInWater,
      hasTarget: Boolean(this.currentHit),
      targetName: def ? getBlockName(def.id, def.name) : '',
      targetInteractable: def?.interactable ?? '',
      muted: this.sound.muted,
      breakProgress,
      damageFlash: this.damageFlash,
      activeWeather: this.activeWeather,
      timeOfDay: this.timeOfDay,
      canContinue: listSavedWorlds().length > 0,
    });
  }

  // ---- Window / Keyboard / Mouse Event Handlers ----

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'KeyE') {
      if (this.mode === 'playing') this.setMode('inventory');
      else if (this.mode === 'inventory') this.setMode('playing');
      return;
    }
    if (e.code === 'Escape') {
      this.handleBackButton();
      return;
    }
    if (this.mode !== 'playing') return;

    this.keys.add(e.code);
    if (e.code === 'KeyF' && isCreativeMode(this.worldSettings.gameMode)) {
      this.toggleFlying();
    }
    if (e.code === 'Space') {
      e.preventDefault();
      this.player.jumpBuffer = 0.14;
    }
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.replace('Digit', ''));
      if (n >= 1 && n <= 9) this.selectSlot(n - 1);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public handleDesktopMouseDown(button: number): void {
    if (this.mode !== 'playing') return;
    this.sound.unlock();
    if (!this.pointerLocked && this.renderer.domElement.requestPointerLock) {
      try {
        this.renderer.domElement.requestPointerLock();
      } catch {
        // Unsupported on mobile WebView
      }
    }
    if (button === 0) this.setBreakHeld(true);
    if (button === 2) this.setPlaceHeld(true);
  }

  public handleDesktopMouseUp(button: number): void {
    if (button === 0) this.setBreakHeld(false);
    if (button === 2) this.setPlaceHeld(false);
  }

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.pointerLocked && this.mode === 'playing') {
      this.addLookDelta(e.movementX, e.movementY);
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.mode !== 'playing') return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.selectSlot((this.selectedSlot + dir + 9) % 9);
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('contextmenu', this.handleContextMenu);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('wheel', this.handleWheel);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('contextmenu', this.handleContextMenu);
    this.sound.dispose();
    this.particles.dispose();
    this.weather.dispose();
    this.entities.dispose();
    this.waterTex.dispose();
    this.renderer.dispose();
  }
}
