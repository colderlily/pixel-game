// Keyboard and pointer state, sampled once per frame.

const BLOCKED_DEFAULTS = new Set(["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;
}

export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  /** Last click on the game canvas, in normalized device coordinates. */
  click: { x: number; y: number } | null = null;
  wheel = 0;
  /** Sideways mouse movement this frame while the right button is held (for turning the camera). */
  lookDX = 0;
  private dragging = false;
  /** Set by the game: the mouse-camera option is on, so a click grabs the mouse. */
  mouseLook = false;
  private canvas: HTMLCanvasElement;

  /** The mouse is grabbed by the game (moving it turns the camera). */
  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** Give the mouse pointer back (for menus, or when the option is off). */
  releaseMouse() {
    if (this.locked) document.exitPointerLock?.();
  }

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener("keydown", (event) => {
      // Typing in a text box (like a Bird Journal note) is not game input.
      if (isTextField(event.target)) return;
      if (BLOCKED_DEFAULTS.has(event.code) && !(event.target instanceof HTMLButtonElement)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.down.add(event.code);
    });
    window.addEventListener("keyup", (event) => this.down.delete(event.code));
    window.addEventListener("blur", () => this.down.clear());
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    canvas.addEventListener("pointerdown", (event) => {
      if (event.button === 2) {
        this.dragging = true;
        canvas.setPointerCapture?.(event.pointerId);
        return;
      }
      if (event.button !== 0) return;
      if (this.mouseLook) {
        // First click grabs the mouse; while grabbed, clicks don't walk you somewhere.
        if (!this.locked) {
          const req = canvas.requestPointerLock?.() as unknown;
          if (req instanceof Promise) req.catch(() => undefined);
        }
        return;
      }
      const rect = canvas.getBoundingClientRect();
      this.click = {
        x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
        y: -(((event.clientY - rect.top) / rect.height) * 2 - 1),
      };
    });
    canvas.addEventListener("pointermove", (event) => {
      if (this.dragging || this.locked) this.lookDX += event.movementX;
    });
    const stopDrag = (event: PointerEvent) => {
      if (event.button === 2 || event.buttons === 0) this.dragging = false;
    };
    canvas.addEventListener("pointerup", stopDrag);
    canvas.addEventListener("pointercancel", () => (this.dragging = false));
    canvas.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        this.wheel += Math.sign(event.deltaY);
      },
      { passive: false },
    );
  }

  isDown(...codes: string[]): boolean {
    return codes.some((code) => this.down.has(code));
  }

  justPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  /** Forget one-shot presses so they are not handled twice. */
  consume(code: string) {
    this.pressed.delete(code);
  }

  clearClick() {
    this.click = null;
  }

  endFrame() {
    this.pressed.clear();
    this.click = null;
    this.wheel = 0;
    this.lookDX = 0;
  }
}

/** Number row keys mapped to inventory slots 0..10. */
export const SLOT_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "KeyH"];
