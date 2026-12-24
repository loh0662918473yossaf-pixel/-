/**
 * Dedicated multi-touch Pointer Events input manager.
 * Guarantees independent pointer ID tracking, window-level fallback listeners
 * when setPointerCapture is unsupported in Android WebViews, zero stuck inputs
 * on menu open/close/blur/visibilitychange, and live diagnostics for Control Test Mode.
 */

export interface ControlTestState {
  activePointers: number;
  joystickTested: boolean;
  joystickX: number;
  joystickY: number;
  lookTested: boolean;
  lookDx: number;
  lookDy: number;
  jumpHeld: boolean;
  jumpCount: number;
  breakHeld: boolean;
  breakCount: number;
  placeHeld: boolean;
  placeCount: number;
  flyDownHeld: boolean;
  flyToggleCount: number;
  hotbarCount: number;
  lastHotbarSlot: number;
  hudMenuCount: number;
  lastHudMenu: string;
  lastEventType: string;
  pointerDownCount: number;
  pointerCancelCount: number;
  lostCaptureCount: number;
}

export interface TouchControllerCallbacks {
  onMove: (nx: number, ny: number) => void;
  onLook: (dx: number, dy: number) => void;
  onJump: (held: boolean) => void;
  onBreak: (held: boolean) => void;
  onPlace: (held: boolean) => void;
  onFlyDown: (held: boolean) => void;
  onFlyToggle: () => void;
  onMouseDown: (button: number) => void;
  onMouseUp: (button: number) => void;
  onUnlockAudio: () => void;
  onTestUpdate: (state: ControlTestState) => void;
}

function captureSafe(el: HTMLElement, id: number): void {
  try {
    el.setPointerCapture(id);
  } catch {
    // Some WebViews reject capture for synthetic pointers; window fallback covers it.
  }
}

function releaseSafe(el: HTMLElement, id: number): void {
  try {
    if (el.hasPointerCapture(id)) {
      el.releasePointerCapture(id);
    }
  } catch {
    // Ignore
  }
}

export class TouchController {
  private readonly cb: TouchControllerCallbacks;
  private readonly joystickZone: HTMLElement;
  private readonly joystickBase: HTMLElement;
  private readonly joystickKnob: HTMLElement;
  private readonly lookZone: HTMLElement;
  private readonly btnBreak: HTMLElement;
  private readonly btnPlace: HTMLElement;
  private readonly btnJump: HTMLElement;
  private readonly btnFlyDown: HTMLElement;
  private readonly btnFlyToggle: HTMLElement;

  // Independent pointer trackers
  private activePointerIds = new Set<number>();
  private joyId: number | null = null;
  private lookId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;

  private breakId: number | null = null;
  private placeId: number | null = null;
  private jumpId: number | null = null;
  private flyDownId: number | null = null;
  private mouseHeldButtons = new Set<number>();

  private enabled = false;
  private testEmitDirty = false;
  private testRafId = 0;

  public readonly testState: ControlTestState = {
    activePointers: 0,
    joystickTested: false,
    joystickX: 0,
    joystickY: 0,
    lookTested: false,
    lookDx: 0,
    lookDy: 0,
    jumpHeld: false,
    jumpCount: 0,
    breakHeld: false,
    breakCount: 0,
    placeHeld: false,
    placeCount: 0,
    flyDownHeld: false,
    flyToggleCount: 0,
    hotbarCount: 0,
    lastHotbarSlot: 1,
    hudMenuCount: 0,
    lastHudMenu: '—',
    lastEventType: 'none',
    pointerDownCount: 0,
    pointerCancelCount: 0,
    lostCaptureCount: 0,
  };

  constructor(
    elements: {
      joystickZone: HTMLElement;
      joystickBase: HTMLElement;
      joystickKnob: HTMLElement;
      lookZone: HTMLElement;
      btnBreak: HTMLElement;
      btnPlace: HTMLElement;
      btnJump: HTMLElement;
      btnFlyDown: HTMLElement;
      btnFlyToggle: HTMLElement;
    },
    callbacks: TouchControllerCallbacks
  ) {
    this.joystickZone = elements.joystickZone;
    this.joystickBase = elements.joystickBase;
    this.joystickKnob = elements.joystickKnob;
    this.lookZone = elements.lookZone;
    this.btnBreak = elements.btnBreak;
    this.btnPlace = elements.btnPlace;
    this.btnJump = elements.btnJump;
    this.btnFlyDown = elements.btnFlyDown;
    this.btnFlyToggle = elements.btnFlyToggle;
    this.cb = callbacks;

    this.bind();
  }

  public setEnabled(on: boolean): void {
    if (this.enabled === on) return;
    this.enabled = on;
    if (!on) {
      this.releaseAll();
    }
  }

  public recordHotbarTap(slotIndex: number): void {
    this.testState.hotbarCount++;
    this.testState.lastHotbarSlot = slotIndex + 1;
    this.scheduleTestEmit();
  }

  public recordHudMenuTap(label: string): void {
    this.testState.hudMenuCount++;
    this.testState.lastHudMenu = label;
    this.scheduleTestEmit();
  }

  public resetTestState(): void {
    this.testState.joystickTested = false;
    this.testState.joystickX = 0;
    this.testState.joystickY = 0;
    this.testState.lookTested = false;
    this.testState.lookDx = 0;
    this.testState.lookDy = 0;
    this.testState.jumpCount = 0;
    this.testState.breakCount = 0;
    this.testState.placeCount = 0;
    this.testState.flyToggleCount = 0;
    this.testState.hotbarCount = 0;
    this.testState.hudMenuCount = 0;
    this.testState.lastHudMenu = '—';
    this.testState.lastEventType = 'none';
    this.testState.pointerDownCount = 0;
    this.testState.pointerCancelCount = 0;
    this.testState.lostCaptureCount = 0;
    this.scheduleTestEmit();
  }

  private scheduleTestEmit(): void {
    if (this.testEmitDirty) return;
    this.testEmitDirty = true;
    this.testRafId = requestAnimationFrame(() => {
      this.testEmitDirty = false;
      this.testState.activePointers = this.activePointerIds.size;
      this.cb.onTestUpdate({ ...this.testState });
    });
  }

  public releaseAll(): void {
    this.activePointerIds.clear();

    if (this.joyId !== null) {
      releaseSafe(this.joystickZone, this.joyId);
      this.joyId = null;
    }
    this.joystickKnob.style.transform = 'translate(0px, 0px)';
    this.joystickBase.classList.remove('active');
    this.cb.onMove(0, 0);
    this.testState.joystickX = 0;
    this.testState.joystickY = 0;

    if (this.lookId !== null) {
      releaseSafe(this.lookZone, this.lookId);
      this.lookId = null;
    }

    if (this.breakId !== null) {
      releaseSafe(this.btnBreak, this.breakId);
      this.breakId = null;
    }
    this.btnBreak.classList.remove('pressed');
    this.cb.onBreak(false);
    this.testState.breakHeld = false;

    if (this.placeId !== null) {
      releaseSafe(this.btnPlace, this.placeId);
      this.placeId = null;
    }
    this.btnPlace.classList.remove('pressed');
    this.cb.onPlace(false);
    this.testState.placeHeld = false;

    if (this.jumpId !== null) {
      releaseSafe(this.btnJump, this.jumpId);
      this.jumpId = null;
    }
    this.btnJump.classList.remove('pressed');
    this.cb.onJump(false);
    this.testState.jumpHeld = false;

    if (this.flyDownId !== null) {
      releaseSafe(this.btnFlyDown, this.flyDownId);
      this.flyDownId = null;
    }
    this.btnFlyDown.classList.remove('pressed');
    this.cb.onFlyDown(false);
    this.testState.flyDownHeld = false;

    this.mouseHeldButtons.forEach((b) => this.cb.onMouseUp(b));
    this.mouseHeldButtons.clear();

    this.scheduleTestEmit();
  }

  private updateJoystick(clientX: number, clientY: number): void {
    const rect = this.joystickBase.getBoundingClientRect();
    if (rect.width < 10) return;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const nx = dx / maxR;
    const ny = -dy / maxR;
    // Small deadzone eliminates thumb jitter
    const mag = Math.hypot(nx, ny);
    const outX = mag < 0.1 ? 0 : nx;
    const outY = mag < 0.1 ? 0 : ny;

    this.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.cb.onMove(outX, outY);
    this.testState.joystickX = outX;
    this.testState.joystickY = outY;
    if (mag >= 0.2) this.testState.joystickTested = true;
    this.scheduleTestEmit();
  }

  private endPointer(pointerId: number, pointerType: string): void {
    this.activePointerIds.delete(pointerId);

    if (pointerId === this.joyId) {
      releaseSafe(this.joystickZone, pointerId);
      this.joyId = null;
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
      this.joystickBase.classList.remove('active');
      this.cb.onMove(0, 0);
      this.testState.joystickX = 0;
      this.testState.joystickY = 0;
    }

    if (pointerId === this.lookId) {
      releaseSafe(this.lookZone, pointerId);
      this.lookId = null;
    }

    if (pointerId === this.breakId) {
      releaseSafe(this.btnBreak, pointerId);
      this.breakId = null;
      this.btnBreak.classList.remove('pressed');
      this.cb.onBreak(false);
      this.testState.breakHeld = false;
    }

    if (pointerId === this.placeId) {
      releaseSafe(this.btnPlace, pointerId);
      this.placeId = null;
      this.btnPlace.classList.remove('pressed');
      this.cb.onPlace(false);
      this.testState.placeHeld = false;
    }

    if (pointerId === this.jumpId) {
      releaseSafe(this.btnJump, pointerId);
      this.jumpId = null;
      this.btnJump.classList.remove('pressed');
      this.cb.onJump(false);
      this.testState.jumpHeld = false;
    }

    if (pointerId === this.flyDownId) {
      releaseSafe(this.btnFlyDown, pointerId);
      this.flyDownId = null;
      this.btnFlyDown.classList.remove('pressed');
      this.cb.onFlyDown(false);
      this.testState.flyDownHeld = false;
    }

    if (pointerType === 'mouse' && this.mouseHeldButtons.size > 0) {
      this.mouseHeldButtons.forEach((b) => this.cb.onMouseUp(b));
      this.mouseHeldButtons.clear();
    }

    this.scheduleTestEmit();
  }

  private onGlobalPointerDown = (e: PointerEvent): void => {
    this.activePointerIds.add(e.pointerId);
    this.testState.pointerDownCount++;
    this.testState.lastEventType = `down:${e.pointerType}`;
    this.scheduleTestEmit();
  };

  private onGlobalPointerMove = (e: PointerEvent): void => {
    if (!this.enabled) return;
    if (e.pointerId === this.joyId) {
      e.preventDefault();
      this.updateJoystick(e.clientX, e.clientY);
    } else if (e.pointerId === this.lookId) {
      e.preventDefault();
      const dx = e.clientX - this.lastLookX;
      const dy = e.clientY - this.lastLookY;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
      if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
        this.cb.onLook(dx, dy);
        this.testState.lookDx = Math.round(dx);
        this.testState.lookDy = Math.round(dy);
        if (Math.hypot(dx, dy) >= 2) this.testState.lookTested = true;
        this.scheduleTestEmit();
      }
    }
  };

  private onGlobalPointerUp = (e: PointerEvent): void => {
    this.testState.lastEventType = `up:${e.pointerType}`;
    this.endPointer(e.pointerId, e.pointerType);
  };

  private onGlobalPointerCancel = (e: PointerEvent): void => {
    this.testState.pointerCancelCount++;
    this.testState.lastEventType = `cancel:${e.pointerType}`;
    this.endPointer(e.pointerId, e.pointerType);
  };

  private onJoyDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    this.cb.onUnlockAudio();
    if (this.joyId !== null) return;
    this.joyId = e.pointerId;
    this.activePointerIds.add(e.pointerId);
    this.joystickBase.classList.add('active');
    captureSafe(this.joystickZone, e.pointerId);
    this.updateJoystick(e.clientX, e.clientY);
  };

  private onLookDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    this.cb.onUnlockAudio();
    if (e.pointerType === 'mouse') {
      this.mouseHeldButtons.add(e.button);
      this.cb.onMouseDown(e.button);
      return;
    }
    e.preventDefault();
    if (this.lookId !== null) return;
    this.lookId = e.pointerId;
    this.activePointerIds.add(e.pointerId);
    this.lastLookX = e.clientX;
    this.lastLookY = e.clientY;
    captureSafe(this.lookZone, e.pointerId);
    this.scheduleTestEmit();
  };

  private onBreakDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    this.cb.onUnlockAudio();
    if (this.breakId !== null) return;
    this.breakId = e.pointerId;
    this.activePointerIds.add(e.pointerId);
    this.btnBreak.classList.add('pressed');
    captureSafe(this.btnBreak, e.pointerId);
    this.cb.onBreak(true);
    this.testState.breakHeld = true;
    this.testState.breakCount++;
    this.scheduleTestEmit();
  };

  private onPlaceDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    this.cb.onUnlockAudio();
    if (this.placeId !== null) return;
    this.placeId = e.pointerId;
    this.activePointerIds.add(e.pointerId);
    this.btnPlace.classList.add('pressed');
    captureSafe(this.btnPlace, e.pointerId);
    this.cb.onPlace(true);
    this.testState.placeHeld = true;
    this.testState.placeCount++;
    this.scheduleTestEmit();
  };

  private onJumpDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    this.cb.onUnlockAudio();
    if (this.jumpId !== null) return;
    this.jumpId = e.pointerId;
    this.activePointerIds.add(e.pointerId);
    this.btnJump.classList.add('pressed');
    captureSafe(this.btnJump, e.pointerId);
    this.cb.onJump(true);
    this.testState.jumpHeld = true;
    this.testState.jumpCount++;
    this.scheduleTestEmit();
  };

  private onFlyDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    this.cb.onUnlockAudio();
    if (this.flyDownId !== null) return;
    this.flyDownId = e.pointerId;
    this.activePointerIds.add(e.pointerId);
    this.btnFlyDown.classList.add('pressed');
    captureSafe(this.btnFlyDown, e.pointerId);
    this.cb.onFlyDown(true);
    this.testState.flyDownHeld = true;
    this.scheduleTestEmit();
  };

  private onFlyToggleDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    this.cb.onUnlockAudio();
    this.cb.onFlyToggle();
    this.testState.flyToggleCount++;
    this.scheduleTestEmit();
  };

  private onLostCapture = (e: PointerEvent): void => {
    this.testState.lostCaptureCount++;
    this.testState.lastEventType = 'lostcapture';
    this.endPointer(e.pointerId, e.pointerType);
  };

  private onWindowBlur = (): void => {
    this.testState.lastEventType = 'blur-reset';
    this.releaseAll();
  };

  private onViewportResize = (): void => {
    if (this.activePointerIds.size > 0 || this.joyId !== null || this.lookId !== null) {
      this.testState.lastEventType = 'resize-reset';
      this.releaseAll();
    }
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.testState.lastEventType = 'hidden-reset';
      this.releaseAll();
    }
  };

  private onPreventGesture = (e: Event): void => {
    e.preventDefault();
  };

  private bind(): void {
    // Capture-free global tracking guarantees recovery even if WebView drops setPointerCapture
    window.addEventListener('pointerdown', this.onGlobalPointerDown, { passive: true });
    window.addEventListener('pointermove', this.onGlobalPointerMove, { passive: false });
    window.addEventListener('pointerup', this.onGlobalPointerUp, { passive: true });
    window.addEventListener('pointercancel', this.onGlobalPointerCancel, { passive: true });
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onViewportResize);
    window.addEventListener('orientationchange', this.onViewportResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    // Block Safari/WebView pinch/double-tap zoom gestures
    document.addEventListener('gesturestart', this.onPreventGesture, { passive: false });
    document.addEventListener('gesturechange', this.onPreventGesture, { passive: false });

    this.joystickZone.addEventListener('pointerdown', this.onJoyDown);
    this.joystickZone.addEventListener('lostpointercapture', this.onLostCapture);

    this.lookZone.addEventListener('pointerdown', this.onLookDown);
    this.lookZone.addEventListener('lostpointercapture', this.onLostCapture);

    this.btnBreak.addEventListener('pointerdown', this.onBreakDown);
    this.btnBreak.addEventListener('lostpointercapture', this.onLostCapture);

    this.btnPlace.addEventListener('pointerdown', this.onPlaceDown);
    this.btnPlace.addEventListener('lostpointercapture', this.onLostCapture);

    this.btnJump.addEventListener('pointerdown', this.onJumpDown);
    this.btnJump.addEventListener('lostpointercapture', this.onLostCapture);

    this.btnFlyDown.addEventListener('pointerdown', this.onFlyDown);
    this.btnFlyDown.addEventListener('lostpointercapture', this.onLostCapture);

    this.btnFlyToggle.addEventListener('pointerdown', this.onFlyToggleDown);
  }

  public dispose(): void {
    cancelAnimationFrame(this.testRafId);
    this.releaseAll();
    window.removeEventListener('pointerdown', this.onGlobalPointerDown);
    window.removeEventListener('pointermove', this.onGlobalPointerMove);
    window.removeEventListener('pointerup', this.onGlobalPointerUp);
    window.removeEventListener('pointercancel', this.onGlobalPointerCancel);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onViewportResize);
    window.removeEventListener('orientationchange', this.onViewportResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('gesturestart', this.onPreventGesture);
    document.removeEventListener('gesturechange', this.onPreventGesture);

    this.joystickZone.removeEventListener('pointerdown', this.onJoyDown);
    this.joystickZone.removeEventListener('lostpointercapture', this.onLostCapture);

    this.lookZone.removeEventListener('pointerdown', this.onLookDown);
    this.lookZone.removeEventListener('lostpointercapture', this.onLostCapture);

    this.btnBreak.removeEventListener('pointerdown', this.onBreakDown);
    this.btnBreak.removeEventListener('lostpointercapture', this.onLostCapture);

    this.btnPlace.removeEventListener('pointerdown', this.onPlaceDown);
    this.btnPlace.removeEventListener('lostpointercapture', this.onLostCapture);

    this.btnJump.removeEventListener('pointerdown', this.onJumpDown);
    this.btnJump.removeEventListener('lostpointercapture', this.onLostCapture);

    this.btnFlyDown.removeEventListener('pointerdown', this.onFlyDown);
    this.btnFlyDown.removeEventListener('lostpointercapture', this.onLostCapture);

    this.btnFlyToggle.removeEventListener('pointerdown', this.onFlyToggleDown);
  }
}
