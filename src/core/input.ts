// Keyboard and pointer state, sampled once per frame.

const BLOCKED_DEFAULTS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  /** Last click on the game canvas, in normalized device coordinates. */
  click: { x: number; y: number } | null = null;
  wheel = 0;

  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener("keydown", (event) => {
      if (BLOCKED_DEFAULTS.has(event.code) && !(event.target instanceof HTMLButtonElement)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.down.add(event.code);
    });
    window.addEventListener("keyup", (event) => this.down.delete(event.code));
    window.addEventListener("blur", () => this.down.clear());
    canvas.addEventListener("pointerdown", (event) => {
      const rect = canvas.getBoundingClientRect();
      this.click = {
        x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
        y: -(((event.clientY - rect.top) / rect.height) * 2 - 1),
      };
    });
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
  }
}

/** Number row keys mapped to inventory slots 0..10. */
export const SLOT_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus"];
