// The loading screen shown while a game builds its world.
// Everything on it moves with CSS animations of transform and opacity: those keep playing
// even while the game is busy building, so the screen never looks frozen.

import { SEASON } from "./seasons";

interface Look {
  emoji: string;
  sky: string;
  tips: string[];
}

const LOOKS: Record<string, Look> = {
  Greenmeadow: {
    emoji: "🏝️",
    sky: "linear-gradient(#2f6fb4, #7fb8e0 55%, #bfe0ea)",
    tips: [
      "Press J anywhere outside to warp to another island.",
      "Birds hide in the treetops. Look through the binoculars on the Birdwatch Balcony!",
      "Press K to save your game any time.",
      "Skeletons burn up in the sun, so they only come out at night.",
      "Hold SPACE with your sword to charge a spin attack.",
      "Talk to villagers with E: lots of them have quests for you.",
      "Press O for the world map.",
    ],
  },
  "Dragon Sky": { emoji: "🐉", sky: "linear-gradient(#c8463a, #f0a060 60%, #ffe0a0)", tips: ["Pop the goblin balloons with fire!", "There are 8 dragon eggs to rescue."] },
  "Sky Aces": { emoji: "✈️", sky: "linear-gradient(#1a3a8a, #4a8ad8 60%, #bcd8f0)", tips: ["Press 1-9 to switch jets.", "Lock on before you fire a missile!"] },
  "Ninja Cat": { emoji: "🐱", sky: "linear-gradient(#141838, #3a2a5a 60%, #6a4a8a)", tips: ["Stay out of the guards' sight!", "Jump at a wall, then jump again to wall jump."] },
  "Sprout's Sky Garden": { emoji: "🌱", sky: "linear-gradient(#ff8a4a, #ffc08a 55%, #fff0c8)", tips: ["Jump twice for a double jump.", "Land on enemies to stomp them."] },
  "Slime Siege": { emoji: "🟢", sky: "linear-gradient(#2a6a2a, #5aa84a 60%, #b8e09a)", tips: ["Frost towers slow the slimes down.", "Fix the castle between waves."] },
};

/** What drifts down the screen in each season (and the rest of the year). */
const PARTICLES: Record<string, { chars: string[]; fall: boolean; sky?: string; banner?: string }> = {
  christmas: { chars: ["❄", "❅", "❆", "•"], fall: true, sky: "linear-gradient(#0f1f4a, #2a4f8a 55%, #6a94c4)", banner: "🎄 Merry Christmas! 🎁" },
  halloween: { chars: ["🦇", "🍂", "🎃"], fall: true, sky: "linear-gradient(#1a0f2a, #4a2a5a 55%, #c86a2a)", banner: "🎃 Happy Halloween! 🦇" },
  spring: { chars: ["🌸", "🌼", "🌷"], fall: true, banner: "🌷 Happy Spring! 🌸" },
  summer: { chars: ["✨", "☀️"], fall: false, banner: "☀️ Summer is here! ☀️" },
  none: { chars: ["✦", "·"], fall: false },
};

const CSS = `
.ld{position:fixed;inset:0;z-index:9999;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;
  color:#fff;font-family:'Trebuchet MS',system-ui,sans-serif;text-shadow:0 3px 6px rgba(0,0,0,.4);transition:opacity .45s}
.ld.out{opacity:0}
.ld-flake{position:absolute;top:-40px;will-change:transform;animation:ld-fall linear infinite;opacity:.9;pointer-events:none}
.ld-twinkle{position:absolute;will-change:opacity;animation:ld-twinkle ease-in-out infinite;pointer-events:none}
@keyframes ld-fall{from{transform:translate3d(0,0,0) rotate(0)}to{transform:translate3d(var(--drift),110vh,0) rotate(360deg)}}
@keyframes ld-twinkle{0%,100%{opacity:.15}50%{opacity:1}}
.ld-banner{font-size:26px;font-weight:900;padding:6px 18px;border-radius:999px;background:rgba(0,0,0,.25);border:3px solid rgba(255,255,255,.6);animation:ld-pop 1.6s ease-in-out infinite}
@keyframes ld-pop{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
.ld-title{font-size:58px;font-weight:900;letter-spacing:1px}
.ld-scene{position:relative;width:220px;height:150px}
.ld-island{position:absolute;left:30px;bottom:34px;width:160px;height:90px;will-change:transform;animation:ld-bob 2.4s ease-in-out infinite}
@keyframes ld-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
.ld-block{position:absolute;box-shadow:inset -6px -6px 0 rgba(0,0,0,.18),inset 4px 4px 0 rgba(255,255,255,.18)}
.ld-water{position:absolute;left:-30px;right:-30px;bottom:0;height:40px;border-radius:50%;background:rgba(255,255,255,.18);will-change:transform;animation:ld-wave 2.4s ease-in-out infinite}
@keyframes ld-wave{0%,100%{transform:scaleX(1)}50%{transform:scaleX(1.08)}}
.ld-emoji{position:absolute;left:50%;top:-6px;font-size:40px;transform:translateX(-50%)}
.ld-bar{width:min(420px,70vw);height:22px;border-radius:12px;background:rgba(0,0,0,.28);border:3px solid #fff;overflow:hidden;position:relative}
.ld-fill{position:absolute;top:0;bottom:0;width:40%;border-radius:8px;
  background:repeating-linear-gradient(45deg,#ffe08a 0 14px,#ffc840 14px 28px);will-change:transform;animation:ld-slide 1.3s ease-in-out infinite}
@keyframes ld-slide{0%{transform:translateX(-100%)}100%{transform:translateX(260%)}}
.ld-tip{font-size:19px;max-width:min(620px,86vw);text-align:center;opacity:.95}
.ld-tip b{color:#ffe08a}
`;

/** Make the loading screen for a game and put it on the page. Call done() to fade it away. */
export function showLoadingScreen(name: string): { done: () => void } {
  const look = LOOKS[name] ?? LOOKS.Greenmeadow;
  const season = PARTICLES[SEASON?.id ?? "none"];
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  const cover = document.createElement("div");
  cover.className = "ld";
  cover.style.background = season.sky ?? look.sky;

  // Falling snow (or bats, or petals), or twinkling sparkles.
  for (let i = 0; i < 46; i++) {
    const p = document.createElement("div");
    p.textContent = season.chars[i % season.chars.length];
    const size = 10 + Math.random() * 18;
    p.style.fontSize = `${size}px`;
    p.style.left = `${Math.random() * 100}%`;
    if (season.fall) {
      p.className = "ld-flake";
      p.style.setProperty("--drift", `${(Math.random() - 0.5) * 160}px`);
      p.style.animationDuration = `${5 + Math.random() * 7}s`;
      p.style.animationDelay = `${-Math.random() * 12}s`;
    } else {
      p.className = "ld-twinkle";
      p.style.top = `${Math.random() * 100}%`;
      p.style.animationDuration = `${1.5 + Math.random() * 2.5}s`;
      p.style.animationDelay = `${-Math.random() * 4}s`;
    }
    cover.appendChild(p);
  }

  if (season.banner) {
    const banner = document.createElement("div");
    banner.className = "ld-banner";
    banner.textContent = season.banner;
    cover.appendChild(banner);
  }

  // A little blocky island bobbing on the water.
  const scene = document.createElement("div");
  scene.className = "ld-scene";
  const water = document.createElement("div");
  water.className = "ld-water";
  scene.appendChild(water);
  const island = document.createElement("div");
  island.className = "ld-island";
  const snowy = SEASON?.id === "christmas";
  const block = (x: number, y: number, w: number, h: number, color: string) => {
    const b = document.createElement("div");
    b.className = "ld-block";
    Object.assign(b.style, { left: `${x}px`, bottom: `${y}px`, width: `${w}px`, height: `${h}px`, background: color });
    island.appendChild(b);
  };
  block(10, 0, 140, 26, "#8a5a32"); // dirt
  block(0, 22, 160, 18, snowy ? "#f4f8fc" : "#4fae4f"); // grass (or snow)
  block(22, 40, 10, 22, "#6b4226"); // tree trunk
  block(10, 58, 34, 22, "#2f8a3a");
  block(16, 78, 22, snowy ? 10 : 14, snowy ? "#ffffff" : "#3f9a45");
  block(104, 40, 40, 26, "#d9c69a"); // a little house
  block(98, 64, 52, 12, "#b64c3c");
  block(118, 40, 12, 16, "#6b4226");
  const emoji = document.createElement("div");
  emoji.className = "ld-emoji";
  emoji.textContent = look.emoji;
  island.appendChild(emoji);
  scene.appendChild(island);
  cover.appendChild(scene);

  const title = document.createElement("div");
  title.className = "ld-title";
  title.textContent = name;
  cover.appendChild(title);

  const bar = document.createElement("div");
  bar.className = "ld-bar";
  bar.innerHTML = `<div class="ld-fill"></div>`;
  cover.appendChild(bar);

  const tip = document.createElement("div");
  tip.className = "ld-tip";
  tip.innerHTML = `<b>Tip:</b> `;
  tip.append(look.tips[Math.floor(Math.random() * look.tips.length)]);
  cover.appendChild(tip);

  document.body.appendChild(cover);
  return {
    done: () => {
      cover.classList.add("out");
      setTimeout(() => {
        cover.remove();
        style.remove();
      }, 500);
    },
  };
}
