import type { BirdInfo, BirdLook } from "./birds";

// The "you found a bird" card, and the round binocular view.

export interface BirdCardChoice {
  key: string;
  label: string;
  disabled?: boolean;
  /** Only works once something is written in the notebook. */
  needsNote?: boolean;
  onPick: () => void;
}

/** How much you have to write before the journal pays out. */
export const MIN_NOTE_LENGTH = 3;

let card: HTMLDivElement | null = null;
let vignette: HTMLDivElement | null = null;
let vignetteLabel: HTMLDivElement | null = null;

interface BirdPhoto {
  src: string;
  page: string;
}

/** Photos already looked up, by Wikipedia title (null: none available). */
const photoCache = new Map<string, Promise<BirdPhoto | null>>();

/** Look up the lead photo of a bird's Wikipedia article. Only the article title is sent. */
function loadPhoto(wiki: string): Promise<BirdPhoto | null> {
  let request = photoCache.get(wiki);
  if (!request) {
    request = fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wiki)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const src: unknown = data?.thumbnail?.source ?? data?.originalimage?.source;
        const page: unknown = data?.content_urls?.desktop?.page;
        return typeof src === "string" ? { src, page: typeof page === "string" ? page : `https://en.wikipedia.org/wiki/${wiki}` } : null;
      })
      .catch(() => null);
    photoCache.set(wiki, request);
  }
  return request;
}

/** Photos fully downloaded and decoded, ready to show instantly. */
const readyPhotos = new Map<string, { img: HTMLImageElement; page: string }>();
const preloading = new Map<string, Promise<{ img: HTMLImageElement; page: string } | null>>();

/** Wikimedia thumbnails are 320px wide; ask for a sharper 640px one. */
function sharper(src: string): string {
  return src.replace(/\/(\d+)px-/, (match, width) => (Number(width) < 640 ? "/640px-" : match));
}

function decodeImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

/** Download and decode a bird's photo ahead of time, so its card can show it with no flicker. */
export function preloadPhoto(wiki: string): Promise<{ img: HTMLImageElement; page: string } | null> {
  let request = preloading.get(wiki);
  if (!request) {
    request = loadPhoto(wiki).then(async (photo) => {
      if (!photo) return null;
      const img = await decodeImage(sharper(photo.src)).catch(() => decodeImage(photo.src)).catch(() => null);
      if (!img) return null;
      const ready = { img, page: photo.page };
      readyPhotos.set(wiki, ready);
      return ready;
    });
    preloading.set(wiki, request);
  }
  return request;
}

/** Start downloading every bird's photo in the background. */
export function preloadBirdPhotos(wikis: string[]) {
  for (const wiki of wikis) void preloadPhoto(wiki);
}

const hex = (color: number) => `#${color.toString(16).padStart(6, "0")}`;

/** A side-view field-guide sketch of the bird, drawn from its colors. */
function drawPortrait(look: BirdLook): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 150;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#dfe9d6";
  ctx.fillRect(0, 0, 200, 150);
  // Branch
  ctx.fillStyle = "#6b4226";
  ctx.fillRect(10, 118, 180, 10);
  const upright = look.upright === true;
  const ellipse = (x: number, y: number, rx: number, ry: number, rot: number, color: number) => {
    ctx.fillStyle = hex(color);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  };
  // Tail
  ctx.fillStyle = hex(look.tail ?? look.wing);
  ctx.beginPath();
  if (upright) {
    ctx.moveTo(78, 95);
    ctx.lineTo(62, 130);
    ctx.lineTo(80, 132);
  } else {
    ctx.moveTo(70, 92);
    ctx.lineTo(28, 108);
    ctx.lineTo(34, 118);
  }
  ctx.fill();
  if (look.tailTip !== undefined) ellipse(upright ? 70 : 31, upright ? 130 : 113, 6, 4, 0, look.tailTip);
  // Body, breast, wing
  if (upright) {
    ellipse(100, 85, 26, 38, 0, look.body);
    ellipse(110, 88, 15, 30, 0, look.breast);
    ellipse(92, 84, 15, 28, 0.15, look.wing);
  } else {
    ellipse(95, 92, 36, 22, -0.15, look.body);
    ellipse(112, 98, 22, 15, -0.2, look.breast);
    ellipse(86, 88, 24, 12, -0.25, look.wing);
  }
  if (look.wingTip !== undefined) ellipse(upright ? 86 : 66, upright ? 104 : 94, 6, 4, 0, look.wingTip);
  // Head
  const hx = upright ? 104 : 128;
  const hy = upright ? 42 : 72;
  const hr = upright ? 22 : 17;
  if (look.crest !== undefined) {
    ctx.fillStyle = hex(look.crest);
    ctx.beginPath();
    ctx.moveTo(hx - hr * 0.6, hy - hr * 0.5);
    ctx.lineTo(hx - hr * 1.3, hy - hr * 1.5);
    ctx.lineTo(hx + hr * 0.3, hy - hr * 0.8);
    ctx.fill();
  }
  if (look.earTufts) {
    ctx.fillStyle = hex(look.head);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + s * hr * 0.3, hy - hr * 0.6);
      ctx.lineTo(hx + s * hr * 0.8, hy - hr * 1.5);
      ctx.lineTo(hx + s * hr * 0.9, hy - hr * 0.4);
      ctx.fill();
    }
  }
  ellipse(hx, hy, hr, hr, 0, look.head);
  if (look.cap !== undefined) {
    ctx.fillStyle = hex(look.cap);
    ctx.beginPath();
    ctx.arc(hx, hy, hr, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
  }
  if (look.cheek !== undefined) ellipse(hx + (upright ? 0 : 3), hy + 3, hr * 0.7, hr * 0.45, 0, look.cheek);
  if (look.mask !== undefined) ellipse(hx + hr * 0.45, hy - 1, hr * 0.6, hr * 0.28, 0, look.mask);
  if (look.bib !== undefined) ellipse(hx + hr * 0.3, hy + hr * 0.85, hr * 0.5, hr * 0.35, 0, look.bib);
  if (look.collar !== undefined) ellipse(hx - 4, hy + hr * 0.95, hr * 0.85, 4, 0, look.collar);
  // Beak
  ctx.fillStyle = hex(look.beak);
  ctx.beginPath();
  const bx = hx + hr * (upright ? 0.2 : 0.85);
  const by = hy + (upright ? hr * 0.25 : 0);
  const length = look.longBeak ? 30 : 13;
  ctx.moveTo(bx, by - 5);
  ctx.lineTo(bx + (upright ? length * 0.2 : length), by + (upright ? length * 0.7 : 1));
  ctx.lineTo(bx, by + 5);
  ctx.fill();
  // Eye (owls and eagles show a yellow iris)
  const ex = upright ? hx + 4 : hx + hr * 0.35;
  const ey = hy - hr * 0.15;
  if (look.eye !== undefined) ellipse(ex, ey, 6, 6, 0, look.eye);
  ellipse(ex, ey, 3, 3, 0, 0x0d0d0d);
  return canvas;
}

function ensureCard(): HTMLDivElement {
  if (card) return card;
  card = document.createElement("div");
  Object.assign(card.style, {
    position: "fixed",
    left: "50%",
    top: "50%",
    transform: "translate(-50%, -50%)",
    width: "min(96vw, 900px)",
    maxHeight: "90vh",
    overflow: "auto",
    boxSizing: "border-box",
    padding: "18px 20px",
    background: "#1d2924",
    border: "3px solid #d7c994",
    borderRadius: "8px",
    boxShadow: "0 0 0 3px #10151a, 0 8px 30px rgba(0,0,0,.6)",
    color: "#fff2b3",
    fontFamily: "monospace",
    zIndex: "100000",
    display: "none",
  });
  document.body.appendChild(card);
  return card;
}

/** A lined notebook page to write in. */
function notebookPage(note: string, onNote: (text: string) => void, onChange: (text: string) => void): HTMLDivElement {
  const page = document.createElement("div");
  Object.assign(page.style, {
    flex: "1 1 260px",
    minWidth: "240px",
    display: "flex",
    flexDirection: "column",
    padding: "12px 14px",
    background: "#f6efd6",
    border: "2px solid #b8a06a",
    borderLeft: "10px solid #8a5a32",
    borderRadius: "4px",
    boxShadow: "inset 0 0 12px rgba(120,90,40,.25)",
    color: "#3a2414",
  });
  const label = document.createElement("div");
  label.textContent = "✏ My Notebook";
  Object.assign(label.style, { fontWeight: "bold", marginBottom: "6px", color: "#6b4226" });
  const text = document.createElement("textarea");
  text.value = note;
  text.placeholder = "Write what you see: its colors, where it was, what it was doing...";
  text.maxLength = 500;
  Object.assign(text.style, {
    flex: "1",
    minHeight: "220px",
    resize: "vertical",
    border: "none",
    outline: "none",
    padding: "0 2px",
    color: "#2a3a6a",
    fontFamily: "'Comic Sans MS', 'Segoe Print', cursive, monospace",
    fontSize: "15px",
    lineHeight: "24px",
    // Ruled lines like a real notebook page.
    background: "repeating-linear-gradient(transparent 0, transparent 23px, #a9c4e0 23px, #a9c4e0 24px)",
  });
  text.addEventListener("input", () => {
    onNote(text.value);
    onChange(text.value);
  });
  text.addEventListener("keydown", (event) => {
    if (event.key === "Escape") text.blur();
  });
  const saved = document.createElement("div");
  saved.textContent = "Saved in your Bird Journal as you type.";
  Object.assign(saved.style, { marginTop: "6px", fontSize: "11px", color: "#8a7a5a" });
  page.append(label, text, saved);
  return page;
}

export function showBirdCard(bird: BirdInfo, heading: string, choices: BirdCardChoice[], footer = "", note = "", onNote: (text: string) => void = () => {}) {
  const el = ensureCard();
  el.replaceChildren();
  const top = document.createElement("div");
  top.textContent = heading;
  Object.assign(top.style, { color: "#9fe6a0", fontSize: "13px", marginBottom: "6px" });
  const name = document.createElement("div");
  name.textContent = bird.name;
  Object.assign(name.style, { fontSize: "22px", fontWeight: "bold", color: "#ffe08a" });
  const latin = document.createElement("div");
  latin.textContent = bird.scientific;
  Object.assign(latin.style, { fontStyle: "italic", color: "#d5d4c3", marginBottom: "10px" });
  // A real photo from Wikipedia, in a fixed-size frame so nothing jumps around.
  // If it isn't downloaded yet, a "Loading photo..." box fades into it; the drawn
  // sketch only appears if the photo can't be loaded at all (e.g. no internet).
  const portrait = document.createElement("div");
  Object.assign(portrait.style, { margin: "0 auto 10px", width: "100%", maxWidth: "340px", textAlign: "center" });
  const frame = document.createElement("div");
  Object.assign(frame.style, {
    height: "240px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#10151a",
    border: "2px solid #d7c994",
    borderRadius: "4px",
    overflow: "hidden",
    color: "#9a9a8a",
    fontSize: "12px",
  });
  const credit = document.createElement("a");
  Object.assign(credit.style, { display: "block", marginTop: "3px", fontSize: "11px", color: "#c5c6b7", minHeight: "14px" });
  portrait.append(frame, credit);
  const show = (img: HTMLImageElement, page: string, fade: boolean) => {
    const photo = img.cloneNode() as HTMLImageElement;
    photo.alt = `Photo of a ${bird.name}`;
    // The whole photo, scaled to fit (never cropped), so the bird's head is always in view.
    Object.assign(photo.style, { maxWidth: "100%", maxHeight: "100%", objectFit: "contain", opacity: fade ? "0" : "1", transition: "opacity 250ms" });
    frame.replaceChildren(photo);
    if (fade) requestAnimationFrame(() => (photo.style.opacity = "1"));
    credit.href = page;
    credit.target = "_blank";
    credit.rel = "noopener noreferrer";
    credit.textContent = "Photo: Wikipedia (Wikimedia Commons)";
  };
  const ready = readyPhotos.get(bird.wiki);
  if (ready) {
    show(ready.img, ready.page, false);
  } else {
    frame.textContent = "Loading photo...";
    const shownFor = bird.id;
    card!.dataset.bird = shownFor;
    void preloadPhoto(bird.wiki).then((loaded) => {
      if (card?.dataset.bird !== shownFor || !portrait.isConnected) return;
      if (loaded) {
        show(loaded.img, loaded.page, true);
      } else {
        const sketch = drawPortrait(bird.look);
        Object.assign(sketch.style, { width: "200px", height: "150px", imageRendering: "pixelated" });
        frame.replaceChildren(sketch);
        credit.textContent = "Drawing (the photo couldn't be loaded)";
      }
    });
  }
  const facts = document.createElement("ul");
  Object.assign(facts.style, { margin: "0 0 12px", paddingLeft: "20px", lineHeight: "1.5", color: "#fffbe3" });
  for (const fact of bird.facts) {
    const li = document.createElement("li");
    li.textContent = fact;
    facts.appendChild(li);
  }
  const buttons = document.createElement("div");
  Object.assign(buttons.style, { display: "flex", flexDirection: "column", gap: "6px" });
  // Journal buttons unlock once you've written something in the notebook.
  const refresh: Array<(written: boolean) => void> = [];
  for (const choice of choices) {
    const button = document.createElement("button");
    button.type = "button";
    const style = (locked: boolean) => {
      button.disabled = locked;
      button.textContent = `${choice.key}  ${choice.label}${choice.needsNote && locked && !choice.disabled ? "  (write in your notebook first ✏)" : ""}`;
      Object.assign(button.style, {
        textAlign: "left",
        padding: "8px 12px",
        border: "2px solid #ffe08a",
        borderRadius: "4px",
        background: locked ? "#3a3f3a" : "#4b6b3c",
        color: locked ? "#9a9a8a" : "#fffbe3",
        fontFamily: "monospace",
        fontSize: "13px",
        cursor: locked ? "default" : "pointer",
      });
    };
    const update = (written: boolean) => style(choice.disabled === true || (choice.needsNote === true && !written));
    update(note.trim().length >= MIN_NOTE_LENGTH);
    refresh.push(update);
    button.addEventListener("click", () => {
      if (!button.disabled) choice.onPick();
    });
    buttons.appendChild(button);
  }
  const onChange = (text: string) => refresh.forEach((update) => update(text.trim().length >= MIN_NOTE_LENGTH));
  // Two pages side by side: the bird and its facts on the left, your notebook on the right.
  const spread = document.createElement("div");
  Object.assign(spread.style, { display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "stretch", marginBottom: "12px" });
  const left = document.createElement("div");
  Object.assign(left.style, { flex: "1 1 320px", minWidth: "260px" });
  facts.style.margin = "0";
  left.append(name, latin, portrait, facts);
  spread.append(left, notebookPage(note, onNote, onChange));
  el.append(top, spread, buttons);
  if (footer) {
    const note = document.createElement("div");
    note.textContent = footer;
    Object.assign(note.style, { marginTop: "10px", color: "#c5c6b7", fontSize: "12px" });
    el.appendChild(note);
  }
  el.style.display = "block";
}

export function hideBirdCard() {
  if (!card) return;
  // If the notebook still has the keyboard, give it back to the game.
  const active = document.activeElement;
  if (active instanceof HTMLElement && card.contains(active)) active.blur();
  card.style.display = "none";
}

/** The dark ring you see through binoculars, with a caption under it. */
export function setBinocularView(visible: boolean, caption = "") {
  if (!vignette) {
    vignette = document.createElement("div");
    Object.assign(vignette.style, {
      position: "fixed",
      inset: "0",
      pointerEvents: "none",
      zIndex: "99996",
      background: "radial-gradient(ellipse 46% 46% at 50% 48%, transparent 86%, rgba(0,0,0,.92) 100%)",
      display: "none",
    });
    vignetteLabel = document.createElement("div");
    Object.assign(vignetteLabel.style, {
      position: "absolute",
      left: "50%",
      bottom: "5%",
      transform: "translateX(-50%)",
      color: "#fff2b3",
      fontFamily: "monospace",
      fontSize: "14px",
      textAlign: "center",
      textShadow: "1px 1px 0 #000",
      whiteSpace: "pre-line",
    });
    vignette.appendChild(vignetteLabel);
    document.body.appendChild(vignette);
  }
  vignette.style.display = visible ? "block" : "none";
  if (vignetteLabel) vignetteLabel.textContent = caption;
}
