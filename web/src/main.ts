import './styles.css';
import {
  GameModeType,
  GraphicsQuality,
  WeatherMode,
  WorldSizeKey,
} from './config';
import { BlockWorldEngine, HudSnapshot, ScreenMode } from './engine';
import { ControlTestState, TouchController } from './input';
import { ALL_ITEMS, INVENTORY_SIZE, ITEM_DEFS, ItemCategory } from './items';
import {
  applyLanguageToDom,
  getItemLocalized,
  getModeLabel,
  getSizeLabel,
  LanguageCode,
  t,
  UiStrings,
} from './i18n';
import {
  canCraftRecipe,
  CRAFTING_RECIPES,
  findSmeltingRecipe,
} from './recipes';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element: #${id}`);
  return el as T;
}

// ---- Global Runtime Error Capture (first so boot crashes are always recorded) ----
const runtimeErrors: string[] = [];
function recordRuntimeError(msg: string): void {
  const entry = msg.slice(0, 140);
  runtimeErrors.push(entry);
  if (runtimeErrors.length > 20) runtimeErrors.shift();
}
window.addEventListener('error', (ev) => {
  recordRuntimeError(ev.message || String(ev.error || 'Unknown error'));
});
window.addEventListener('unhandledrejection', (ev) => {
  recordRuntimeError(`Promise: ${String(ev.reason || 'Unknown rejection')}`);
});

// Toast & Pickup helpers
let toastTimer: number | null = null;
const toastEl = byId('toast');
function showToast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.add('hidden'), 2100);
}

let pickupTimer: number | null = null;
const pickupEl = byId('pickup-pop');
function showPickupPop(itemId: number, count: number): void {
  const def = ITEM_DEFS[itemId];
  const name = def ? getItemLocalized(itemId, def.name, def.description).name : t().emptySlot;
  pickupEl.textContent = `+${count} ${name}`;
  pickupEl.classList.remove('hidden');
  if (pickupTimer !== null) clearTimeout(pickupTimer);
  pickupTimer = window.setTimeout(() => pickupEl.classList.add('hidden'), 1200);
}

// DOM References
const gameRoot = byId('game-root');
const waterOverlay = byId('water-overlay');
const damageOverlay = byId('damage-overlay');
const dragGhost = byId('drag-ghost');

const screens: Record<ScreenMode, HTMLElement> = {
  title: byId('screen-title'),
  create: byId('screen-create'),
  worlds: byId('screen-worlds'),
  playing: byId('hud'),
  inventory: byId('screen-inventory'),
  crafting: byId('screen-crafting'),
  furnace: byId('screen-furnace'),
  chest: byId('screen-chest'),
  multiplayer: byId('screen-multiplayer'),
  settings: byId('screen-settings'),
  paused: byId('screen-paused'),
};

// Title
const btnContinue = byId<HTMLButtonElement>('btn-continue');
const btnOpenCreate = byId<HTMLButtonElement>('btn-open-create');
const btnOpenWorlds = byId<HTMLButtonElement>('btn-open-worlds');
const btnOpenMultiplayer = byId<HTMLButtonElement>('btn-open-multiplayer');
const btnTitleSettings = byId<HTMLButtonElement>('btn-title-settings');

// Multiplayer Modal
const btnMpClose = byId<HTMLButtonElement>('btn-mp-close');
const btnMpOk = byId<HTMLButtonElement>('btn-mp-ok');

// Create World
const btnCreateBack = byId<HTMLButtonElement>('btn-create-back');
const createModeGrid = byId('create-mode-grid');
const inputWorldName = byId<HTMLInputElement>('input-world-name');
const inputWorldSeed = byId<HTMLInputElement>('input-world-seed');
const btnRandomSeed = byId<HTMLButtonElement>('btn-random-seed');
const createSizeRow = byId('create-size-row');
const createWeatherRow = byId('create-weather-row');
const chkDayNight = byId<HTMLInputElement>('chk-day-night');
const chkEnemies = byId<HTMLInputElement>('chk-enemies');
const chkAnimals = byId<HTMLInputElement>('chk-animals');
const btnCreatePlay = byId<HTMLButtonElement>('btn-create-play');

// Worlds
const btnWorldsBack = byId<HTMLButtonElement>('btn-worlds-back');
const worldsList = byId('worlds-list');

// HUD
const touchLookZone = byId('touch-look-zone');
const targetBadge = byId('target-badge');
const breakRing = byId('break-ring');
const hudModeTag = byId('hud-mode-tag');
const hudFps = byId('hud-fps');
const hudCoords = byId('hud-coords');
const survivalBars = byId('survival-bars');
const hpBar = byId('hp-bar');
const hungerBar = byId('hunger-bar');
const btnHudBag = byId<HTMLButtonElement>('btn-hud-bag');
const btnHudCraft = byId<HTMLButtonElement>('btn-hud-craft');
const btnHudMute = byId<HTMLButtonElement>('btn-hud-mute');
const btnHudSettings = byId<HTMLButtonElement>('btn-hud-settings');
const btnHudPause = byId<HTMLButtonElement>('btn-hud-pause');
const hudLongpressTip = byId('hud-longpress-tip');
const btnSneak = byId<HTMLButtonElement>('btn-sneak');
const joystickZone = byId('joystick-zone');
const joystickBase = byId('joystick-base');
const joystickKnob = byId('joystick-knob');
const hotbarEl = byId('hotbar');
const flyControls = byId('fly-controls');
const btnFlyToggle = byId<HTMLButtonElement>('btn-fly-toggle');
const btnFlyDown = byId<HTMLButtonElement>('btn-fly-down');
const btnAttack = byId<HTMLButtonElement>('btn-attack');
const btnUse = byId<HTMLButtonElement>('btn-use');
const btnBreak = byId<HTMLButtonElement>('btn-break');
const btnPlace = byId<HTMLButtonElement>('btn-place');
const btnPlaceGlyph = byId('btn-place-glyph');
const btnPlaceLbl = byId('btn-place-lbl');
const btnJump = byId<HTMLButtonElement>('btn-jump');

// Control Test Mode Overlay
const hudStats = byId('hud-stats');
const controlTestOverlay = byId('control-test-overlay');
const btnCtQa = byId<HTMLButtonElement>('btn-ct-qa');
const btnCtReset = byId<HTMLButtonElement>('btn-ct-reset');
const btnCtClose = byId<HTMLButtonElement>('btn-ct-close');
const ctPointers = byId('ct-pointers');
const ctFps = byId('ct-fps');
const ctJoy = byId('ct-joy');
const ctLook = byId('ct-look');
const ctJump = byId('ct-jump');
const ctBreak = byId('ct-break');
const ctPlace = byId('ct-place');
const ctHotbar = byId('ct-hotbar');
const ctMenu = byId('ct-menu');
const ctErrors = byId('ct-errors');
const ctEvents = byId('ct-events');
const ctQaLog = byId('ct-qa-log');

// Inventory
const btnInvClose = byId<HTMLButtonElement>('btn-inv-close');
const tabInvBag = byId<HTMLButtonElement>('tab-inv-bag');
const tabInvCraft = byId<HTMLButtonElement>('tab-inv-craft');
const tabInvCreative = byId<HTMLButtonElement>('tab-inv-creative');
const invPanelBag = byId('inv-panel-bag');
const invPanelCraft = byId('inv-panel-craft');
const invPanelCreative = byId('inv-panel-creative');
const invGridBackpack = byId('inv-grid-backpack');
const invGridHotbar = byId('inv-grid-hotbar');
const invCraftList = byId('inv-craft-list');
const creativeFilterRow = byId('creative-filter-row');
const creativeCatalogGrid = byId('creative-catalog-grid');
const itemTooltip = byId('item-tooltip');

// Crafting Table / Furnace / Chest
const btnCraftClose = byId<HTMLButtonElement>('btn-craft-close');
const tableCraftList = byId('table-craft-list');
const craftTooltip = byId('craft-tooltip');
const btnFurnaceClose = byId<HTMLButtonElement>('btn-furnace-close');
const furnaceSlotIn = byId('furnace-slot-in');
const furnaceSlotFuel = byId('furnace-slot-fuel');
const furnaceSlotOut = byId<HTMLButtonElement>('furnace-slot-out');
const furnaceFuelFill = byId('furnace-fuel-fill');
const furnaceProgFill = byId('furnace-prog-fill');
const furnaceInvGrid = byId('furnace-inv-grid');
const btnChestClose = byId<HTMLButtonElement>('btn-chest-close');
const chestGrid = byId('chest-grid');
const chestPlayerGrid = byId('chest-player-grid');

// Settings
const btnSettingsClose = byId<HTMLButtonElement>('btn-settings-close');
const rngSfx = byId<HTMLInputElement>('rng-sfx');
const rngMusic = byId<HTMLInputElement>('rng-music');
const rngSens = byId<HTMLInputElement>('rng-sens');
const rngFov = byId<HTMLInputElement>('rng-fov');
const rngRender = byId<HTMLInputElement>('rng-render');
const valSfx = byId('val-sfx');
const valMusic = byId('val-music');
const valSens = byId('val-sens');
const valFov = byId('val-fov');
const valRender = byId('val-render');
const settingsLangRow = byId('settings-lang-row');
const settingsQualityRow = byId('settings-quality-row');
const chkInvertCam = byId<HTMLInputElement>('chk-invert-cam');
const chkPerfMode = byId<HTMLInputElement>('chk-perf-mode');
const chkControlTest = byId<HTMLInputElement>('chk-control-test');

// Pause
const pauseWorldName = byId('pause-world-name');
const btnPauseResume = byId<HTMLButtonElement>('btn-pause-resume');
const btnPausePlay = byId<HTMLButtonElement>('btn-pause-play');
const btnPauseSave = byId<HTMLButtonElement>('btn-pause-save');
const btnPauseTest = byId<HTMLButtonElement>('btn-pause-test');
const btnPauseSettings = byId<HTMLButtonElement>('btn-pause-settings');
const btnPauseWorlds = byId<HTMLButtonElement>('btn-pause-worlds');
const btnPauseTitle = byId<HTMLButtonElement>('btn-pause-title');

// UI State (ALL declared BEFORE engine & touch to guarantee zero TDZ errors)
let lastSnap: HudSnapshot | null = null;
let prevMode: ScreenMode | null = null;
let lastModalHash = '';
let selectedInvSlot: number | null = null;
let activeInvTab: 'bag' | 'craft' | 'creative' = 'bag';
let creativeCategory: 'all' | ItemCategory = 'all';
const draggingSliders = new Set<string>();
let controlTestEnabled = false;
let lastPlaceKey = '';
let hudTapCount = 0;
let hudTapResetTimer: number | null = null;

let createMode: GameModeType = 'survival_normal';
let createSize: WorldSizeKey = 'medium';
let createWeather: WeatherMode = 'auto';

// Pointer Events Drag-and-Drop state for Inventory (declared before handleHudUpdate)
let ptrDragSlot: number | null = null;
let ptrDragPointerId: number | null = null;
let ptrDragStartX = 0;
let ptrDragStartY = 0;
let ptrDragMoved = false;
let ptrHoverEl: HTMLElement | null = null;

// Persistent 9-slot hotbar DOM caches (declared before handleHudUpdate)
const hotbarButtons: HTMLButtonElement[] = [];
const hotbarImgs: HTMLImageElement[] = [];
const hotbarQtys: HTMLSpanElement[] = [];

// Long-press tooltip timer state (declared before handleHudUpdate)
let longpressTimer: number | null = null;
let longpressActivePointer: number | null = null;
let lastLangRendered: LanguageCode | null = null;

// Nullable controller refs so no callback can ever hit TDZ during startup
let touch: TouchController | null = null;

function hideLongPressTip(): void {
  if (longpressTimer !== null) {
    clearTimeout(longpressTimer);
    longpressTimer = null;
  }
  longpressActivePointer = null;
  hudLongpressTip.classList.add('hidden');
}

function showLongPressTip(anchor: HTMLElement, tipKey: keyof UiStrings): void {
  const label = t()[tipKey];
  if (!label) return;
  hudLongpressTip.textContent = label;
  const rect = anchor.getBoundingClientRect();
  const vw = window.innerWidth || 800;
  const cx = Math.min(Math.max(rect.left + rect.width * 0.5, 56), vw - 56);
  const topY = Math.max(rect.top - 8, 36);
  hudLongpressTip.style.left = `${Math.round(cx)}px`;
  hudLongpressTip.style.top = `${Math.round(topY)}px`;
  hudLongpressTip.classList.remove('hidden');
}

// ---- Control Test Mode & QA Overlay Sync ----
function renderControlTestState(st: ControlTestState): void {
  if (!controlTestEnabled) return;
  ctPointers.textContent = `PTR: ${st.activePointers}`;
  ctPointers.classList.toggle('live', st.activePointers > 0);

  if (lastSnap) {
    ctFps.textContent = `FPS: ${lastSnap.fps}`;
  }

  ctJoy.textContent = `JOY: ${st.joystickX.toFixed(1)},${st.joystickY.toFixed(1)}`;
  ctJoy.classList.toggle('ok', st.joystickTested);
  ctJoy.classList.toggle('live', st.joystickX !== 0 || st.joystickY !== 0);

  ctLook.textContent = `LOOK: ${st.lookDx},${st.lookDy}`;
  ctLook.classList.toggle('ok', st.lookTested);

  ctJump.textContent = `JMP: ${st.jumpCount}`;
  ctJump.classList.toggle('ok', st.jumpCount > 0);
  ctJump.classList.toggle('live', st.jumpHeld);

  ctBreak.textContent = `BRK: ${st.breakCount}`;
  ctBreak.classList.toggle('ok', st.breakCount > 0);
  ctBreak.classList.toggle('live', st.breakHeld);

  ctPlace.textContent = `PLC: ${st.placeCount}`;
  ctPlace.classList.toggle('ok', st.placeCount > 0);
  ctPlace.classList.toggle('live', st.placeHeld);

  ctHotbar.textContent = `BAR: #${st.lastHotbarSlot} (${st.hotbarCount})`;
  ctHotbar.classList.toggle('ok', st.hotbarCount > 0);

  ctMenu.textContent = `HUD: ${st.lastHudMenu} (${st.hudMenuCount})`;
  ctMenu.classList.toggle('ok', st.hudMenuCount > 0);

  ctErrors.textContent = `ERR: ${runtimeErrors.length}`;
  ctErrors.classList.toggle('ok', runtimeErrors.length === 0);
  ctErrors.classList.toggle('err', runtimeErrors.length > 0);

  ctEvents.textContent = `EVT: ${st.lastEventType} (dn ${st.pointerDownCount} / cn ${st.pointerCancelCount} / lc ${st.lostCaptureCount})`;
}

function setControlTestEnabled(on: boolean): void {
  controlTestEnabled = on;
  chkControlTest.checked = on;
  controlTestOverlay.classList.toggle('hidden', !on);
  if (on && touch) renderControlTestState(touch.testState);
}

// ---- Create Engine & Bulletproof Multi-Touch Controller ----
const engine = new BlockWorldEngine(gameRoot, handleHudUpdate, showToast, showPickupPop);

touch = new TouchController(
  {
    joystickZone,
    joystickBase,
    joystickKnob,
    lookZone: touchLookZone,
    btnBreak,
    btnPlace,
    btnJump,
    btnFlyDown,
    btnFlyToggle,
  },
  {
    onMove: (nx, ny) => engine.setTouchMove(nx, ny),
    onLook: (dx, dy) => engine.addLookDelta(dx, dy),
    onJump: (held) => engine.setTouchJump(held),
    onBreak: (held) => engine.setBreakHeld(held),
    onPlace: (held) => engine.setPlaceHeld(held),
    onFlyDown: (held) => engine.setFlyDown(held),
    onFlyToggle: () => engine.toggleFlying(),
    onMouseDown: (b) => engine.handleDesktopMouseDown(b),
    onMouseUp: (b) => engine.handleDesktopMouseUp(b),
    onUnlockAudio: () => engine.sound.unlock(),
    onTestUpdate: renderControlTestState,
  }
);

// Build persistent 9-slot hotbar DOM once so taps never drop during HUD updates

for (let i = 0; i < 9; i++) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hotbar-slot';
  btn.setAttribute('aria-label', `${t().invHotbar} ${i + 1}`);
  const img = document.createElement('img');
  img.alt = '';
  const qty = document.createElement('span');
  qty.className = 'slot-qty';
  btn.appendChild(img);
  btn.appendChild(qty);
  hotbarEl.appendChild(btn);

  btn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    engine.selectSlot(i);
    touch?.recordHotbarTap(i);
  });
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.detail === 0) {
      engine.selectSlot(i);
      touch?.recordHotbarTap(i);
    }
  });
  hotbarButtons.push(btn);
  hotbarImgs.push(img);
  hotbarQtys.push(qty);
}

// Connect Android MainActivity lifecycle bridge so Back button & onPause always work!
const lifecycle = {
  onBack: (): boolean => {
    touch?.releaseAll();
    return engine.handleBackButton();
  },
  onPause: (): void => {
    touch?.releaseAll();
    if (engine.mode !== 'title') engine.saveCurrentWorld(false);
  },
};
(window as unknown as { BlockWorldLifecycle?: typeof lifecycle }).BlockWorldLifecycle = lifecycle;

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    touch?.releaseAll();
    if (engine.mode === 'playing') engine.saveCurrentWorld(false);
  }
});

// ---- Helper Renderers ----

function renderSlotContent(el: HTMLElement, itemId: number, count: number, showInfinite = false): void {
  el.textContent = '';
  if (itemId <= 0 || count <= 0) return;
  const icon = engine.atlas.icons[itemId];
  if (icon) {
    const img = document.createElement('img');
    img.src = icon;
    img.alt = ITEM_DEFS[itemId]?.name ?? '';
    el.appendChild(img);
  }
  const qty = document.createElement('span');
  qty.className = 'slot-qty';
  qty.textContent = showInfinite ? '∞' : count > 1 ? String(count) : '';
  el.appendChild(qty);
}

function updateSurvivalMeters(hp: number, maxHp: number, hunger: number, maxHunger: number): void {
  const fullHearts = Math.ceil(hp / 2);
  const totalHearts = Math.ceil(maxHp / 2);
  let hearts = '';
  for (let i = 0; i < totalHearts; i++) hearts += i < fullHearts ? '♥' : '♡';
  hpBar.textContent = hearts;
  hpBar.style.color = '#ff5c5c';

  const fullFood = Math.ceil(hunger / 2);
  const totalFood = Math.ceil(maxHunger / 2);
  let food = '';
  for (let i = 0; i < totalFood; i++) food += i < fullFood ? '◆' : '◇';
  hungerBar.textContent = food;
  hungerBar.style.color = '#f2a649';
}

function renderWorldsList(): void {
  const s = t();
  const list = engine.getSavedWorldsList();
  worldsList.textContent = '';
  if (list.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'hint-text';
    empty.textContent = s.worldsEmpty;
    worldsList.appendChild(empty);
    return;
  }
  for (const w of list) {
    const row = document.createElement('div');
    row.className = 'world-row';

    const meta = document.createElement('div');
    meta.className = 'world-row-meta';
    const title = document.createElement('strong');
    title.textContent = w.name;
    const sub = document.createElement('span');
    const dt = new Date(w.updatedAt).toLocaleDateString();
    const modeLabel = getModeLabel(w.gameMode).label;
    const sizeLabel = getSizeLabel(w.worldSize);
    sub.textContent = `${modeLabel} • ${sizeLabel} • ${s.seedLabel} ${w.seed} • ${w.modifiedBlocks} ${s.editsLabel} • ${dt}`;
    meta.appendChild(title);
    meta.appendChild(sub);

    const btns = document.createElement('div');
    btns.className = 'world-row-btns';
    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'px-btn px-btn-emerald px-btn-sm';
    playBtn.textContent = s.btnPlay;
    playBtn.addEventListener('click', () => engine.loadSavedWorldById(w.id));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'px-btn px-btn-danger px-btn-sm';
    delBtn.textContent = s.btnDel;
    delBtn.addEventListener('click', () => {
      engine.deleteSavedWorldById(w.id);
      renderWorldsList();
    });

    btns.appendChild(playBtn);
    btns.appendChild(delBtn);
    row.appendChild(meta);
    row.appendChild(btns);
    worldsList.appendChild(row);
  }
}

// ---- Pointer Events Drag-and-Drop + Tap-to-Swap for Inventory (Works on Android Touchscreens!) ----

function clearInventoryDrag(): void {
  if (ptrHoverEl) {
    ptrHoverEl.classList.remove('drop-hover');
    ptrHoverEl = null;
  }
  ptrDragSlot = null;
  ptrDragPointerId = null;
  ptrDragMoved = false;
  dragGhost.classList.add('hidden');
  dragGhost.textContent = '';
}

window.addEventListener('pointermove', (e) => {
  if (ptrDragSlot === null || e.pointerId !== ptrDragPointerId) return;
  const dist = Math.hypot(e.clientX - ptrDragStartX, e.clientY - ptrDragStartY);
  if (dist > 10 && !ptrDragMoved) {
    ptrDragMoved = true;
    const item = lastSnap?.inventorySlots[ptrDragSlot];
    if (item && item.itemId > 0) {
      const icon = engine.atlas.icons[item.itemId];
      if (icon) {
        dragGhost.textContent = '';
        const img = document.createElement('img');
        img.src = icon;
        dragGhost.appendChild(img);
        dragGhost.classList.remove('hidden');
      }
    }
  }
  if (ptrDragMoved) {
    e.preventDefault();
    dragGhost.style.left = `${e.clientX}px`;
    dragGhost.style.top = `${e.clientY}px`;
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-inv-idx]') ?? null;
    if (ptrHoverEl !== under) {
      ptrHoverEl?.classList.remove('drop-hover');
      ptrHoverEl = under;
      ptrHoverEl?.classList.add('drop-hover');
    }
  }
}, { passive: false });

window.addEventListener('pointerup', (e) => {
  if (ptrDragSlot === null || e.pointerId !== ptrDragPointerId) return;
  const from = ptrDragSlot;
  const moved = ptrDragMoved;
  const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-inv-idx]') ?? null;
  const to = under ? Number(under.dataset.invIdx) : null;
  clearInventoryDrag();

  if (moved && to !== null && Number.isInteger(to) && to !== from) {
    engine.swapInventorySlots(from, to);
    selectedInvSlot = null;
  } else if (!moved) {
    // Crisp tap-to-swap & inspect
    const snap = lastSnap;
    if (!snap) return;
    const slot = snap.inventorySlots[from];
    const item = ITEM_DEFS[slot.itemId];
    if (item) {
      const loc = getItemLocalized(item.id, item.name, item.description);
      itemTooltip.textContent = `${loc.name} — ${loc.description} (×${slot.count})`;
    } else {
      itemTooltip.textContent = t().emptySlot;
    }

    if (selectedInvSlot === null) {
      if (slot.itemId > 0) selectedInvSlot = from;
    } else if (selectedInvSlot === from) {
      selectedInvSlot = null;
    } else {
      engine.swapInventorySlots(selectedInvSlot, from);
      selectedInvSlot = null;
    }
    renderInventoryGrids(snap);
  }
});

window.addEventListener('pointercancel', clearInventoryDrag);

function renderInventoryGrids(snap: HudSnapshot): void {
  const buildSlot = (idx: number): HTMLButtonElement => {
    const slot = snap.inventorySlots[idx];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.invIdx = String(idx);
    btn.className = 'inv-slot' + (selectedInvSlot === idx ? ' selected' : '');
    const def = slot.itemId > 0 ? ITEM_DEFS[slot.itemId] : undefined;
    const loc = def ? getItemLocalized(def.id, def.name, def.description) : null;
    btn.setAttribute('aria-label', loc ? `${loc.name} ×${slot.count}` : `${t().emptySlot} ${idx + 1}`);
    renderSlotContent(
      btn,
      slot.itemId,
      slot.count,
      snap.isCreative && slot.itemId > 0 && ITEM_DEFS[slot.itemId]?.isBlock
    );

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ptrDragSlot = idx;
      ptrDragPointerId = e.pointerId;
      ptrDragStartX = e.clientX;
      ptrDragStartY = e.clientY;
      ptrDragMoved = false;
    });
    return btn;
  };

  invGridBackpack.textContent = '';
  for (let i = 9; i < INVENTORY_SIZE; i++) invGridBackpack.appendChild(buildSlot(i));
  invGridHotbar.textContent = '';
  for (let i = 0; i < 9; i++) invGridHotbar.appendChild(buildSlot(i));
}

function renderRecipeList(
  target: HTMLElement,
  includeTable: boolean,
  snap: HudSnapshot,
  tooltipEl: HTMLElement
): void {
  target.textContent = '';
  const recipes = includeTable ? CRAFTING_RECIPES : CRAFTING_RECIPES.filter((r) => !r.requiresTable);
  for (const r of recipes) {
    const outItem = ITEM_DEFS[r.outId];
    if (!outItem) continue;
    const outLoc = getItemLocalized(outItem.id, outItem.name, outItem.description);
    const can = canCraftRecipe(r, snap.inventorySlots);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'recipe-card' + (can ? ' craftable' : '');

    const icon = engine.atlas.icons[r.outId];
    if (icon) {
      const img = document.createElement('img');
      img.className = 'recipe-icon';
      img.src = icon;
      img.alt = outLoc.name;
      card.appendChild(img);
    }

    const meta = document.createElement('div');
    meta.className = 'recipe-meta';
    const title = document.createElement('strong');
    title.textContent = `${outLoc.name} ×${r.outCount}`;
    const ingText = r.ingredients
      .map((ing) => {
        const iDef = ITEM_DEFS[ing.itemId];
        const iName = iDef ? getItemLocalized(iDef.id, iDef.name, iDef.description).name : '?';
        return `${ing.count} ${iName}`;
      })
      .join(' + ');
    const sub = document.createElement('span');
    sub.textContent = ingText;
    meta.appendChild(title);
    meta.appendChild(sub);
    card.appendChild(meta);

    card.addEventListener('click', () => {
      tooltipEl.textContent = `${outLoc.name} — ${outLoc.description}`;
      engine.craftRecipeById(r.id);
    });
    target.appendChild(card);
  }
}

function renderCreativeCatalog(): void {
  creativeCatalogGrid.textContent = '';
  const items = ALL_ITEMS.filter((it) => creativeCategory === 'all' || it.category === creativeCategory);
  for (const it of items) {
    const loc = getItemLocalized(it.id, it.name, it.description);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'catalog-btn';
    btn.setAttribute('aria-label', loc.name);
    const icon = engine.atlas.icons[it.id];
    if (icon) {
      const img = document.createElement('img');
      img.src = icon;
      img.alt = loc.name;
      btn.appendChild(img);
    }
    const label = document.createElement('span');
    label.textContent = loc.name.length > 10 ? `${loc.name.slice(0, 9)}…` : loc.name;
    btn.appendChild(label);
    btn.addEventListener('click', () => {
      itemTooltip.textContent = `${loc.name} — ${loc.description}`;
      engine.giveCreativeItem(it.id);
    });
    creativeCatalogGrid.appendChild(btn);
  }
}

function renderFurnace(snap: HudSnapshot): void {
  const s = t();
  const f = snap.furnace;
  renderSlotContent(furnaceSlotIn, f.inputId, f.inputCount);
  if (f.inputId === 0) furnaceSlotIn.textContent = s.furnaceIn;
  renderSlotContent(furnaceSlotFuel, f.fuelId, f.fuelCount);
  if (f.fuelId === 0) furnaceSlotFuel.textContent = s.furnaceFuel;
  renderSlotContent(furnaceSlotOut, f.outputId, f.outputCount);
  if (f.outputId === 0) furnaceSlotOut.textContent = s.furnaceOut;

  const recipe = findSmeltingRecipe(f.inputId);
  const progPct = recipe ? Math.min(100, (f.progress / recipe.duration) * 100) : 0;
  const fuelPct = f.fuelMax > 0 ? Math.min(100, (f.fuelLeft / f.fuelMax) * 100) : 0;
  furnaceProgFill.style.width = `${progPct}%`;
  furnaceFuelFill.style.width = `${fuelPct}%`;

  furnaceInvGrid.textContent = '';
  for (let i = 0; i < INVENTORY_SIZE; i++) {
    const slot = snap.inventorySlots[i];
    if (slot.itemId === 0) continue;
    const def = ITEM_DEFS[slot.itemId];
    const loc = def ? getItemLocalized(def.id, def.name, def.description) : null;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'inv-slot';
    btn.setAttribute('aria-label', loc ? `${loc.name} ×${slot.count}` : s.emptySlot);
    renderSlotContent(btn, slot.itemId, slot.count);
    btn.addEventListener('click', () => {
      if (findSmeltingRecipe(slot.itemId)) engine.loadFurnaceInput(i);
      else if (def?.fuelSeconds) engine.loadFurnaceFuel(i);
      else showToast(s.toastCannotSmelt);
    });
    furnaceInvGrid.appendChild(btn);
  }
}

function renderChest(snap: HudSnapshot): void {
  const s = t();
  chestGrid.textContent = '';
  snap.activeChestSlots.forEach((slot, idx) => {
    const def = slot.itemId > 0 ? ITEM_DEFS[slot.itemId] : undefined;
    const loc = def ? getItemLocalized(def.id, def.name, def.description) : null;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'inv-slot';
    btn.setAttribute('aria-label', loc ? `${loc.name} ×${slot.count}` : `${s.emptySlot} ${idx + 1}`);
    renderSlotContent(btn, slot.itemId, slot.count);
    btn.addEventListener('click', () => engine.transferFromChest(idx));
    chestGrid.appendChild(btn);
  });
  chestPlayerGrid.textContent = '';
  for (let i = 0; i < INVENTORY_SIZE; i++) {
    const slot = snap.inventorySlots[i];
    const def = slot.itemId > 0 ? ITEM_DEFS[slot.itemId] : undefined;
    const loc = def ? getItemLocalized(def.id, def.name, def.description) : null;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'inv-slot';
    btn.setAttribute('aria-label', loc ? `${loc.name} ×${slot.count}` : `${s.emptySlot} ${i + 1}`);
    renderSlotContent(btn, slot.itemId, slot.count);
    btn.addEventListener('click', () => engine.transferToChest(i));
    chestPlayerGrid.appendChild(btn);
  }
}

function syncSettingsControls(snap: HudSnapshot): void {
  const s = snap.settings;
  if (!draggingSliders.has('sfx')) {
    rngSfx.value = String(Math.round(s.soundVolume * 100));
    valSfx.textContent = `${Math.round(s.soundVolume * 100)}%`;
  }
  if (!draggingSliders.has('music')) {
    rngMusic.value = String(Math.round(s.musicVolume * 100));
    valMusic.textContent = `${Math.round(s.musicVolume * 100)}%`;
  }
  if (!draggingSliders.has('sens')) {
    rngSens.value = String(Math.round(s.sensitivity * 100));
    valSens.textContent = `${s.sensitivity.toFixed(1)}x`;
  }
  if (!draggingSliders.has('fov')) {
    rngFov.value = String(s.fov);
    valFov.textContent = `${s.fov}°`;
  }
  if (!draggingSliders.has('render')) {
    rngRender.value = String(s.renderDistance);
    valRender.textContent = `${s.renderDistance} ${t().chunksUnit}`;
  }
  chkInvertCam.checked = s.invertCamera;
  chkPerfMode.checked = s.performanceMode;
  chkControlTest.checked = controlTestEnabled;
  settingsLangRow.querySelectorAll<HTMLButtonElement>('.px-chip').forEach((b) => {
    b.classList.toggle('active', b.dataset.lang === s.language);
  });
  settingsQualityRow.querySelectorAll<HTMLButtonElement>('.px-chip').forEach((b) => {
    b.classList.toggle('active', b.dataset.q === s.graphicsQuality);
  });
}

function handleHudUpdate(snap: HudSnapshot): void {
  lastSnap = snap;
  const s = t();

  if (lastLangRendered !== snap.settings.language) {
    lastLangRendered = snap.settings.language;
    applyLanguageToDom(snap.settings.language);
    lastPlaceKey = '';
  }

  // CRITICAL: disable & release active touch pointers whenever leaving gameplay!
  touch?.setEnabled(snap.mode === 'playing');
  if (snap.mode !== 'playing') {
    hideLongPressTip();
  }
  if (snap.mode !== 'inventory' && ptrDragSlot !== null) {
    clearInventoryDrag();
  }

  (Object.keys(screens) as ScreenMode[]).forEach((m) => {
    screens[m].classList.toggle('hidden', m !== snap.mode);
  });

  btnContinue.classList.toggle('hidden', !snap.canContinue);
  waterOverlay.classList.toggle('hidden', !(snap.mode === 'playing' && snap.headInWater));
  damageOverlay.classList.toggle('hidden', snap.damageFlash <= 0.01);
  if (snap.damageFlash > 0.01) {
    damageOverlay.style.opacity = String(Math.min(1, snap.damageFlash));
  }

  if (snap.mode === 'playing') {
    hudModeTag.textContent = getModeLabel(snap.worldSettings.gameMode).short;
    hudFps.textContent = `${snap.fps} FPS`;
    hudCoords.textContent = `${snap.x},${snap.y},${snap.z}`;
    survivalBars.classList.toggle('hidden', snap.isCreative);
    if (!snap.isCreative) {
      updateSurvivalMeters(snap.hp, snap.maxHp, snap.hunger, snap.maxHunger);
    }

    flyControls.classList.toggle('hidden', !snap.isCreative);
    btnFlyToggle.classList.toggle('active', snap.flying);
    btnFlyDown.classList.toggle('hidden', !snap.flying);
    btnSneak.classList.toggle('active', snap.sneaking);

    btnHudMute.textContent = snap.muted ? s.hudSfxOff : s.hudSfxOn;
    breakRing.classList.toggle('hidden', snap.breakProgress <= 0.02);

    if (snap.hasTarget && snap.targetName) {
      targetBadge.textContent = snap.targetInteractable
        ? `${snap.targetName} [${s.hudUseTag}]`
        : snap.targetName;
      targetBadge.classList.remove('hidden');
    } else {
      targetBadge.classList.add('hidden');
    }

    // Update Place/Use/Eat button label ONLY when changed (never innerHTML mid-press!)
    const held = snap.inventorySlots[snap.selectedSlot];
    const heldDef = held?.itemId ? ITEM_DEFS[held.itemId] : undefined;
    const placeKey = snap.targetInteractable ? 'use' : heldDef?.hungerRestore ? 'eat' : 'place';
    if (placeKey !== lastPlaceKey) {
      lastPlaceKey = placeKey;
      if (placeKey === 'use') {
        btnPlaceGlyph.textContent = '★';
        btnPlaceLbl.textContent = s.hudUseTag;
      } else if (placeKey === 'eat') {
        btnPlaceGlyph.textContent = '◆';
        btnPlaceLbl.textContent = s.hudEat;
      } else {
        btnPlaceGlyph.textContent = '＋';
        btnPlaceLbl.textContent = s.hudPlace;
      }
    }

    if (controlTestEnabled && touch) {
      ctFps.textContent = `FPS: ${snap.fps}`;
      ctErrors.textContent = `ERR: ${runtimeErrors.length}`;
      ctErrors.classList.toggle('ok', runtimeErrors.length === 0);
      ctErrors.classList.toggle('err', runtimeErrors.length > 0);
    }

    if (hotbarButtons.length === 9) {
      for (let i = 0; i < 9; i++) {
        const slot = snap.inventorySlots[i];
        hotbarButtons[i].classList.toggle('selected', i === snap.selectedSlot);
        if (slot && slot.itemId > 0) {
          const icon = engine.atlas.icons[slot.itemId];
          if (hotbarImgs[i].src !== icon) hotbarImgs[i].src = icon ?? '';
          hotbarImgs[i].style.visibility = 'visible';
          const showInf = snap.isCreative && ITEM_DEFS[slot.itemId]?.isBlock;
          hotbarQtys[i].textContent = showInf ? '∞' : slot.count > 1 ? String(slot.count) : '';
        } else {
          hotbarImgs[i].style.visibility = 'hidden';
          hotbarQtys[i].textContent = '';
        }
      }
    }
  }

  const slotSig = snap.inventorySlots.map((s) => `${s.itemId}:${s.count}`).join(',');
  const modalHash = `${snap.mode}|${slotSig}|${snap.furnace.inputCount}|${snap.furnace.fuelCount}|${snap.furnace.outputCount}|${Math.floor(snap.furnace.progress * 10)}|${Math.floor(snap.furnace.fuelLeft * 5)}|${snap.activeChestSlots.map((s) => `${s.itemId}:${s.count}`).join(',')}`;

  if (snap.mode === 'worlds' && prevMode !== 'worlds') renderWorldsList();
  if (snap.mode === 'settings') syncSettingsControls(snap);
  if (snap.mode === 'paused') pauseWorldName.textContent = snap.worldName;
  if (snap.mode === 'inventory') {
    tabInvCreative.classList.toggle('hidden', !snap.isCreative);
    if (prevMode !== 'inventory' || modalHash !== lastModalHash) {
      if (ptrDragSlot === null) renderInventoryGrids(snap);
      renderRecipeList(invCraftList, false, snap, itemTooltip);
      if (activeInvTab === 'creative') renderCreativeCatalog();
    }
  }
  if (snap.mode === 'crafting' && (prevMode !== 'crafting' || modalHash !== lastModalHash)) {
    renderRecipeList(tableCraftList, true, snap, craftTooltip);
  }
  if (snap.mode === 'furnace' && (prevMode !== 'furnace' || modalHash !== lastModalHash)) {
    renderFurnace(snap);
  }
  if (snap.mode === 'chest' && (prevMode !== 'chest' || modalHash !== lastModalHash)) {
    renderChest(snap);
  }

  prevMode = snap.mode;
  lastModalHash = modalHash;
}

// ---- Wire Buttons ----
btnContinue.addEventListener('click', () => engine.startOrContinue());
btnOpenCreate.addEventListener('click', () => {
  engine.sound.unlock();
  engine.sound.playClick();
  engine.setMode('create');
});
btnOpenWorlds.addEventListener('click', () => {
  engine.sound.unlock();
  engine.sound.playClick();
  engine.setMode('worlds');
});
btnOpenMultiplayer.addEventListener('click', () => {
  engine.sound.unlock();
  engine.sound.playClick();
  engine.setMode('multiplayer');
});
btnMpClose.addEventListener('click', () => {
  engine.sound.playClick();
  engine.setMode('title');
});
btnMpOk.addEventListener('click', () => {
  engine.sound.playClick();
  engine.setMode('title');
});
btnTitleSettings.addEventListener('click', () => engine.openSettings('title'));

// Create World
btnCreateBack.addEventListener('click', () => engine.setMode('title'));
btnWorldsBack.addEventListener('click', () => engine.setMode('title'));

createModeGrid.querySelectorAll<HTMLButtonElement>('.mode-card').forEach((card) => {
  card.addEventListener('click', () => {
    createMode = (card.dataset.mode as GameModeType) || 'survival_normal';
    createModeGrid.querySelectorAll('.mode-card').forEach((c) => c.classList.toggle('active', c === card));
    chkEnemies.checked = createMode !== 'creative';
    engine.sound.playSelect();
  });
});

createSizeRow.querySelectorAll<HTMLButtonElement>('.px-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    createSize = (btn.dataset.size as WorldSizeKey) || 'medium';
    createSizeRow.querySelectorAll('.px-chip').forEach((b) => b.classList.toggle('active', b === btn));
    engine.sound.playSelect();
  });
});

createWeatherRow.querySelectorAll<HTMLButtonElement>('.px-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    createWeather = (btn.dataset.weather as WeatherMode) || 'auto';
    createWeatherRow.querySelectorAll('.px-chip').forEach((b) => b.classList.toggle('active', b === btn));
    engine.sound.playSelect();
  });
});

btnRandomSeed.addEventListener('click', () => {
  inputWorldSeed.value = String(Math.floor(Math.random() * 9999999));
  engine.sound.playClick();
});

btnCreatePlay.addEventListener('click', () => {
  engine.createNewWorld({
    name: inputWorldName.value,
    seedText: inputWorldSeed.value,
    gameMode: createMode,
    worldSize: createSize,
    dayNightCycle: chkDayNight.checked,
    spawnEnemies: chkEnemies.checked,
    spawnAnimals: chkAnimals.checked,
    weather: createWeather,
  });
});

// HUD Top Buttons (instant pointer-safe response + menu test tracking)
btnHudBag.addEventListener('click', () => {
  touch?.recordHudMenuTap('BAG');
  engine.sound.unlock();
  engine.sound.playClick();
  setInvTab('bag');
  engine.setMode('inventory');
});
btnHudCraft.addEventListener('click', () => {
  touch?.recordHudMenuTap('CRFT');
  engine.sound.unlock();
  engine.sound.playClick();
  engine.setMode('crafting');
});
btnHudMute.addEventListener('click', () => {
  touch?.recordHudMenuTap('SFX');
  engine.sound.unlock();
  engine.toggleMute();
});
btnHudSettings.addEventListener('click', () => {
  touch?.recordHudMenuTap('OPT');
  engine.openSettings('playing');
});
btnHudPause.addEventListener('click', () => {
  touch?.recordHudMenuTap('PAUSE');
  engine.sound.playClick();
  engine.saveCurrentWorld(false);
  engine.setMode('paused');
});

// Wire new pixel-art HUD buttons (Attack, Use, Sneak) using independent Pointer Events
// WITHOUT modifying TouchController (input.ts)
function bindOneShotActionButton(btn: HTMLButtonElement, label: string, onFire: () => void): void {
  const activePtrs = new Set<number>();
  const clearBtn = (e?: PointerEvent): void => {
    if (e) activePtrs.delete(e.pointerId);
    else activePtrs.clear();
    if (activePtrs.size === 0) btn.classList.remove('pressed');
  };

  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    activePtrs.add(e.pointerId);
    btn.classList.add('pressed');
    engine.sound.unlock();
    navigator.vibrate?.(12);
    touch?.recordHudMenuTap(label);
    onFire();
  });
  btn.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    clearBtn(e);
  });
  btn.addEventListener('pointercancel', (e) => {
    e.stopPropagation();
    clearBtn(e);
  });
  btn.addEventListener('lostpointercapture', () => clearBtn());
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.detail === 0) {
      engine.sound.unlock();
      touch?.recordHudMenuTap(label);
      onFire();
    }
  });
}

bindOneShotActionButton(btnAttack, 'ATK', () => engine.triggerAttack());
bindOneShotActionButton(btnUse, 'USE', () => engine.triggerUseItem());
bindOneShotActionButton(btnSneak, 'SNK', () => engine.toggleSneak());

// Long-press localized tooltips on all HUD buttons carrying data-tip-key
document.querySelectorAll<HTMLElement>('[data-tip-key]').forEach((el) => {
  const tipKey = el.dataset.tipKey as keyof UiStrings | undefined;
  if (!tipKey) return;
  el.addEventListener('pointerdown', (e) => {
    longpressActivePointer = e.pointerId;
    if (longpressTimer !== null) clearTimeout(longpressTimer);
    longpressTimer = window.setTimeout(() => {
      if (longpressActivePointer === e.pointerId) {
        showLongPressTip(el, tipKey);
      }
    }, 420);
  });
  const endTip = (e: PointerEvent): void => {
    if (longpressActivePointer === null || longpressActivePointer === e.pointerId) {
      hideLongPressTip();
    }
  };
  el.addEventListener('pointerup', endTip);
  el.addEventListener('pointercancel', endTip);
  el.addEventListener('pointerleave', endTip);
});
window.addEventListener('blur', hideLongPressTip);

// Hidden triple-tap on HUD stats pill toggles QA / Touch Diagnostics overlay
hudStats.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  hudTapCount++;
  if (hudTapResetTimer !== null) clearTimeout(hudTapResetTimer);
  hudTapResetTimer = window.setTimeout(() => {
    hudTapCount = 0;
  }, 600);
  if (hudTapCount >= 3) {
    hudTapCount = 0;
    setControlTestEnabled(!controlTestEnabled);
  }
});

// Control Test & QA Diagnostics Overlay buttons
function runQaSelfTest(): { passed: number; failed: number; lines: string[] } {
  const lines: string[] = [];
  let passed = 0;
  let failed = 0;
  const check = (name: string, ok: boolean, detail?: string): void => {
    if (ok) {
      passed++;
      lines.push(`PASS: ${name}`);
    } else {
      failed++;
      lines.push(`FAIL: ${name}${detail ? ` (${detail})` : ''}`);
    }
  };

  check('Runtime errors = 0', runtimeErrors.length === 0, runtimeErrors[0]);
  check('TouchController bound', touch !== null);
  check('9 hotbar slots built', hotbarButtons.length === 9, `${hotbarButtons.length}`);
  check(
    'Lifecycle bridge active',
    typeof (window as unknown as { BlockWorldLifecycle?: typeof lifecycle }).BlockWorldLifecycle?.onBack === 'function'
  );

  // Verify releaseAll resets stuck states cleanly
  touch?.releaseAll();
  check(
    'Touch releaseAll clean',
    touch !== null &&
      touch.testState.activePointers === 0 &&
      !touch.testState.jumpHeld &&
      !touch.testState.breakHeld &&
      !touch.testState.placeHeld
  );

  // Verify every button in DOM is present and has a non-empty label or aria-label
  const allButtons = Array.from(document.querySelectorAll('button'));
  const unlabeled = allButtons.filter(
    (b) => b.id && !(b.textContent?.trim() || b.getAttribute('aria-label'))
  );
  check(`Buttons labeled (${allButtons.length})`, allButtons.length >= 30 && unlabeled.length === 0, unlabeled.map((b) => b.id).join(','));

  // Verify core storage & item atlas integrity
  let worldsOk = false;
  try {
    const list = engine.getSavedWorldsList();
    worldsOk = Array.isArray(list);
  } catch (err) {
    lines.push(`ERR: getSavedWorldsList -> ${String(err)}`);
  }
  check('Saved worlds list readable', worldsOk);
  check('Item atlas icons loaded', Object.keys(engine.atlas.icons).length >= 20);

  // Verify Arabic RTL default & required 8 HUD action buttons
  check('Arabic/RTL direction valid', document.documentElement.dir === 'rtl' || document.documentElement.dir === 'ltr', document.documentElement.dir);
  const reqHudIds = ['btn-jump', 'btn-attack', 'btn-break', 'btn-place', 'btn-use', 'btn-hud-bag', 'btn-sneak', 'btn-hud-pause'];
  const missingHud = reqHudIds.filter((id) => !document.getElementById(id));
  check('8 HUD voxel buttons present', missingHud.length === 0, missingHud.join(','));

  // Verify non-destructive screen mode switch cycle
  const origMode = engine.mode;
  try {
    engine.setMode('inventory');
    const inInv = engine.mode === 'inventory';
    engine.setMode('crafting');
    const inCraft = engine.mode === 'crafting';
    engine.setMode(origMode);
    check('Mode switch inv/craft/restore', inInv && inCraft && engine.mode === origMode);
  } catch (err) {
    engine.setMode(origMode);
    check('Mode switch inv/craft/restore', false, String(err));
  }

  ctQaLog.textContent = lines.join('\n');
  ctQaLog.classList.remove('hidden');
  showToast(`QA: ${passed} PASS / ${failed} FAIL`);
  return { passed, failed, lines };
}

btnCtQa.addEventListener('click', () => runQaSelfTest());
btnCtReset.addEventListener('click', () => {
  touch?.resetTestState();
  ctQaLog.classList.add('hidden');
  ctQaLog.textContent = '';
});
btnCtClose.addEventListener('click', () => setControlTestEnabled(false));

(window as unknown as {
  BlockWorldQA?: {
    runSelfTest: typeof runQaSelfTest;
    getErrors: () => string[];
    getMode: () => ScreenMode;
    getTouchState: () => ControlTestState | null;
  };
}).BlockWorldQA = {
  runSelfTest: runQaSelfTest,
  getErrors: () => [...runtimeErrors],
  getMode: () => engine.mode,
  getTouchState: () => (touch ? { ...touch.testState } : null),
};

// Inventory Tabs
function setInvTab(tab: 'bag' | 'craft' | 'creative'): void {
  activeInvTab = tab;
  tabInvBag.classList.toggle('active', tab === 'bag');
  tabInvCraft.classList.toggle('active', tab === 'craft');
  tabInvCreative.classList.toggle('active', tab === 'creative');
  invPanelBag.classList.toggle('hidden', tab !== 'bag');
  invPanelCraft.classList.toggle('hidden', tab !== 'craft');
  invPanelCreative.classList.toggle('hidden', tab !== 'creative');
  if (tab === 'creative') renderCreativeCatalog();
}

tabInvBag.addEventListener('click', () => setInvTab('bag'));
tabInvCraft.addEventListener('click', () => setInvTab('craft'));
tabInvCreative.addEventListener('click', () => setInvTab('creative'));
btnInvClose.addEventListener('click', () => {
  selectedInvSlot = null;
  clearInventoryDrag();
  engine.setMode('playing');
});

creativeFilterRow.querySelectorAll<HTMLButtonElement>('.px-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    creativeCategory = (btn.dataset.cat as 'all' | ItemCategory) || 'all';
    creativeFilterRow.querySelectorAll('.px-chip').forEach((b) => b.classList.toggle('active', b === btn));
    renderCreativeCatalog();
  });
});

// Modals Close
btnCraftClose.addEventListener('click', () => engine.setMode('playing'));
btnFurnaceClose.addEventListener('click', () => engine.setMode('playing'));
furnaceSlotOut.addEventListener('click', () => engine.takeFurnaceOutput());
btnChestClose.addEventListener('click', () => engine.setMode('playing'));

// Pause Menu
btnPauseResume.addEventListener('click', () => engine.setMode('playing'));
btnPausePlay.addEventListener('click', () => engine.setMode('playing'));
btnPauseSave.addEventListener('click', () => engine.saveCurrentWorld(true));
btnPauseTest.addEventListener('click', () => {
  setControlTestEnabled(true);
  engine.setMode('playing');
});
btnPauseSettings.addEventListener('click', () => engine.openSettings('paused'));
btnPauseWorlds.addEventListener('click', () => engine.setMode('worlds'));
btnPauseTitle.addEventListener('click', () => {
  engine.saveCurrentWorld(false);
  engine.setMode('title');
});

// Settings
btnSettingsClose.addEventListener('click', () => engine.closeSettings());

function bindSlider(el: HTMLInputElement, key: string, onInput: (v: number) => void): void {
  el.addEventListener('pointerdown', () => draggingSliders.add(key));
  el.addEventListener('pointerup', () => draggingSliders.delete(key));
  el.addEventListener('pointercancel', () => draggingSliders.delete(key));
  el.addEventListener('input', () => onInput(Number(el.value)));
}

bindSlider(rngSfx, 'sfx', (v) => {
  valSfx.textContent = `${v}%`;
  engine.updateSettings({ soundVolume: v / 100 });
});
bindSlider(rngMusic, 'music', (v) => {
  valMusic.textContent = `${v}%`;
  engine.updateSettings({ musicVolume: v / 100 });
});
bindSlider(rngSens, 'sens', (v) => {
  valSens.textContent = `${(v / 100).toFixed(1)}x`;
  engine.updateSettings({ sensitivity: v / 100 });
});
bindSlider(rngFov, 'fov', (v) => {
  valFov.textContent = `${v}°`;
  engine.updateSettings({ fov: v });
});
bindSlider(rngRender, 'render', (v) => {
  valRender.textContent = `${v} ${t().chunksUnit}`;
  engine.updateSettings({ renderDistance: v });
});

settingsLangRow.querySelectorAll<HTMLButtonElement>('.px-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    const lang: LanguageCode = btn.dataset.lang === 'en' ? 'en' : 'ar';
    engine.updateSettings({ language: lang });
    applyLanguageToDom(lang);
    lastLangRendered = lang;
    lastPlaceKey = '';
    hotbarButtons.forEach((hb, idx) => hb.setAttribute('aria-label', `${t().invHotbar} ${idx + 1}`));
    itemTooltip.textContent = t().invTooltipDefault;
    craftTooltip.textContent = t().craftTooltipDefault;
    if (lastSnap) {
      valRender.textContent = `${lastSnap.settings.renderDistance} ${t().chunksUnit}`;
      renderWorldsList();
      if (lastSnap.mode === 'inventory') {
        renderInventoryGrids(lastSnap);
        renderRecipeList(invCraftList, false, lastSnap, itemTooltip);
        if (activeInvTab === 'creative') renderCreativeCatalog();
      }
      if (lastSnap.mode === 'crafting') renderRecipeList(tableCraftList, true, lastSnap, craftTooltip);
      if (lastSnap.mode === 'furnace') renderFurnace(lastSnap);
      if (lastSnap.mode === 'chest') renderChest(lastSnap);
      engine.refreshHud();
    }
    engine.sound.playSelect();
  });
});

settingsQualityRow.querySelectorAll<HTMLButtonElement>('.px-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    const q = (btn.dataset.q as GraphicsQuality) || 'balanced';
    engine.updateSettings({ graphicsQuality: q });
    engine.sound.playSelect();
  });
});

chkInvertCam.addEventListener('change', () => {
  engine.updateSettings({ invertCamera: chkInvertCam.checked });
});
chkPerfMode.addEventListener('change', () => {
  engine.updateSettings({ performanceMode: chkPerfMode.checked });
});
chkControlTest.addEventListener('change', () => {
  setControlTestEnabled(chkControlTest.checked);
});

// Apply initial language before first HUD sync (prevents TDZ startup crashes).
applyLanguageToDom(engine.settings.language);
lastLangRendered = engine.settings.language;
engine.refreshHud();
