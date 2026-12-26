// On-screen controls for phones and tablets (Fire tablets too), shared by every game.
// A thumb stick on the left and buttons on the right. They "press" the same keys
// the keyboard does, so each game works the same with either one.

/** A phone or tablet: a touch screen and no mouse. (A laptop with a touch screen still uses its mouse.) */
export const TOUCH =
  typeof window !== "undefined" &&
  (window.matchMedia?.("(pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && !window.matchMedia?.("(pointer: fine)").matches));

export interface TouchButton {
  /** What it says on it (a word, maybe with an emoji). */
  label: string;
  /** The key it presses, like "Space" or "KeyF". */
  code: string;
  color?: string;
}

export interface TouchLayout {
  /** Which keys the stick presses: WASD or the arrow keys. */
  stick: "wasd" | "arrows";
  /** The big button in the corner comes first, then the ones around it (up to 6). */
  buttons: TouchButton[];
  /** Small buttons along the top right (pause, map...). */
  top?: TouchButton[];
  /** How far up from the bottom to sit (to stay clear of an item bar). */
  lift?: number;
  /** How far down from the top the small buttons sit (to stay clear of coins and such). */
  topY?: number;
}

export interface TouchControls {
  root: HTMLDivElement;
  show(on: boolean): void;
}

function press(code: string, down: boolean) {
  window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code, key: code, bubbles: true }));
}

const STICK_KEYS = {
  wasd: { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD" },
  arrows: { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" },
};

// Where the buttons around the big one go: [right, bottom] in pixels.
const AROUND: Array<[number, number]> = [[118, 6], [6, 118], [104, 104], [206, 10], [10, 206], [196, 104]];

const CSS = `
.tc{position:fixed;inset:0;pointer-events:none;z-index:50;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font-family:'Trebuchet MS',system-ui,sans-serif}
.tc *{touch-action:none;-webkit-tap-highlight-color:transparent}
.tc-stick{position:absolute;left:18px;width:170px;height:170px;border-radius:50%;background:rgba(255,255,255,.14);border:3px solid rgba(255,255,255,.55);pointer-events:auto;transform-origin:bottom left}
.tc-knob{position:absolute;left:50%;top:50%;width:74px;height:74px;margin:-37px 0 0 -37px;border-radius:50%;background:rgba(255,255,255,.5);border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.3)}
.tc-right{position:absolute;right:16px;width:290px;height:290px;transform-origin:bottom right}
.tc-btn{position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.05;border-radius:50%;border:3px solid rgba(255,255,255,.85);
  color:#fff;font-weight:900;text-shadow:0 2px 3px rgba(0,0,0,.6);pointer-events:auto;box-shadow:0 3px 8px rgba(0,0,0,.3)}
.tc-btn.on{filter:brightness(1.6);transform:scale(.94)}
.tc-top{position:absolute;right:12px;top:12px;display:flex;gap:8px;pointer-events:none}
.tc-top .tc-btn{position:static;border-radius:12px;min-width:52px;height:44px;padding:0 10px;font-size:14px}
`;

/** Hold a button (or the stick) down with a finger: the key stays pressed until that finger lifts. */
function holdable(el: HTMLElement, onDown: (e: PointerEvent) => void, onUp: () => void, onMove?: (e: PointerEvent) => void) {
  let finger = -1;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (finger !== -1) return;
    finger = e.pointerId;
    el.setPointerCapture?.(e.pointerId);
    onDown(e);
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId === finger) onMove?.(e);
  });
  const up = (e: PointerEvent) => {
    if (e.pointerId !== finger) return;
    finger = -1;
    onUp();
  };
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("lostpointercapture", up);
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}

/** Put the controls on the screen (only on phones and tablets: elsewhere it does nothing). */
export function addTouchControls(layout: TouchLayout): TouchControls | undefined {
  if (!TOUCH) return undefined;
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement("div");
  root.className = "tc";
  const lift = layout.lift ?? 0;

  // The thumb stick: drag the knob; it presses a direction key once you push it far enough.
  const stick = document.createElement("div");
  stick.className = "tc-stick";
  stick.style.bottom = `${18 + lift}px`;
  const knob = document.createElement("div");
  knob.className = "tc-knob";
  stick.appendChild(knob);
  root.appendChild(stick);
  const keys = STICK_KEYS[layout.stick];
  const held = new Set<string>();
  const setHeld = (want: Set<string>) => {
    for (const k of held) if (!want.has(k)) { press(k, false); held.delete(k); }
    for (const k of want) if (!held.has(k)) { press(k, true); held.add(k); }
  };
  const moveKnob = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect();
    const radius = r.width / 2;
    let dx = (e.clientX - (r.left + radius)) / radius;
    let dy = (e.clientY - (r.top + radius)) / radius;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    knob.style.transform = `translate(${dx * 48}px, ${dy * 48}px)`;
    const want = new Set<string>();
    // Pushed past the middle: that way. Diagonals press two keys.
    if (len > 0.3) {
      if (dy < -0.38) want.add(keys.up);
      if (dy > 0.38) want.add(keys.down);
      if (dx < -0.38) want.add(keys.left);
      if (dx > 0.38) want.add(keys.right);
    }
    setHeld(want);
  };
  holdable(stick, moveKnob, () => { knob.style.transform = ""; setHeld(new Set()); }, moveKnob);

  // The buttons: one big one in the corner, the rest around it.
  const right = document.createElement("div");
  right.className = "tc-right";
  right.style.bottom = `${16 + lift}px`;
  root.appendChild(right);
  const makeButton = (b: TouchButton, parent: HTMLElement) => {
    const el = document.createElement("div");
    el.className = "tc-btn";
    el.innerHTML = b.label;
    el.style.background = b.color ?? "rgba(255,255,255,.28)";
    parent.appendChild(el);
    holdable(el, () => { el.classList.add("on"); press(b.code, true); }, () => { el.classList.remove("on"); press(b.code, false); });
    return el;
  };
  layout.buttons.slice(0, 7).forEach((b, i) => {
    const el = makeButton(b, right);
    if (i === 0) Object.assign(el.style, { right: "0", bottom: "0", width: "108px", height: "108px", fontSize: "18px" });
    else {
      const [r, bt] = AROUND[i - 1];
      Object.assign(el.style, { right: `${r}px`, bottom: `${bt}px`, width: "72px", height: "72px", fontSize: "13px" });
    }
  });

  if (layout.top?.length) {
    const top = document.createElement("div");
    top.className = "tc-top";
    if (layout.topY !== undefined) top.style.top = `${layout.topY}px`;
    for (const b of layout.top) makeButton(b, top).style.background = b.color ?? "rgba(0,0,0,.45)";
    root.appendChild(top);
  }
  document.body.appendChild(root);

  // On a small screen, shrink both sides so they never run into each other.
  const fit = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const s = Math.max(0.55, Math.min(1, (w - 40) / (170 + 290 + 40), (h - 90 - lift) / 290));
    stick.style.transform = `scale(${s})`;
    right.style.transform = `scale(${s})`;
  };
  window.addEventListener("resize", fit);
  fit();

  // Leaving the app (switching tabs) lets go of everything, so nothing stays stuck down.
  const release = () => {
    setHeld(new Set());
    knob.style.transform = "";
  };
  window.addEventListener("blur", release);
  document.addEventListener("visibilitychange", release);

  // Games call show() every frame, so it only touches the page when it changes.
  let shown = true;
  return {
    root,
    show(on: boolean) {
      if (on === shown) return;
      shown = on;
      root.style.display = on ? "" : "none";
      if (!on) release();
    },
  };
}
