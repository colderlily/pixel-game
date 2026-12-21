import "./style.css";

// No sounds in any game: every sound player starts paused and can never be unpaused.
{
  const Real = window.AudioContext;
  if (Real) {
    class SilentAudio extends Real {
      constructor(opts?: AudioContextOptions) {
        super(opts);
        void super.suspend();
      }
      resume(): Promise<void> { return Promise.resolve(); }
    }
    window.AudioContext = SilentAudio;
    // Extra safety: nothing is ever plugged into the speakers.
    const realConnect = AudioNode.prototype.connect as (...a: unknown[]) => unknown;
    (AudioNode.prototype as unknown as { connect: unknown }).connect = function (this: AudioNode, ...a: unknown[]) {
      if (a[0] instanceof AudioDestinationNode) return a[0];
      return realConnect.apply(this, a);
    };
  }
}

// Pick a game: the island adventure, Dragon Sky, or Sprout's Sky Garden.
const app = document.getElementById("app")!;
const mode = new URLSearchParams(location.search).get("game");

// If a game ever crashes, show what went wrong instead of a black screen.
let errorBox: HTMLDivElement | null = null;
function showError(msg: string) {
  if (!errorBox) {
    errorBox = document.createElement("div");
    Object.assign(errorBox.style, {
      position: "fixed", left: "50%", top: "20px", transform: "translateX(-50%)", zIndex: "99999", maxWidth: "80vw",
      background: "#b8323a", color: "#fff", padding: "16px 22px", borderRadius: "14px", border: "3px solid #fff",
      fontFamily: "'Trebuchet MS', system-ui, sans-serif", fontSize: "18px", boxShadow: "0 6px 18px rgba(0,0,0,0.4)",
    });
    document.body.appendChild(errorBox);
  }
  errorBox.innerHTML = `<b>😵 Oops! The game crashed.</b><br>Tell Claude what this says:<br><code style="font-size:15px"></code>`;
  errorBox.querySelector("code")!.textContent = msg;
}
window.addEventListener("error", (e) => showError(e.message || String(e.error)));
window.addEventListener("unhandledrejection", (e) => showError(String(e.reason)));

// Show a loading screen while a game builds its world, so it's never just black.
async function launch(name: string, load: () => Promise<unknown>) {
  const cover = document.createElement("div");
  cover.innerHTML = `<div style="font-size:44px;font-weight:900">Loading ${name}...</div><div style="font-size:20px;opacity:0.9">Building the world. This can take a little while!</div>`;
  Object.assign(cover.style, {
    position: "fixed", inset: "0", zIndex: "9999", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    gap: "14px", background: "linear-gradient(#3f86c8, #8cc1e2 55%, #d3e6e8)", color: "#fff",
    fontFamily: "'Trebuchet MS', system-ui, sans-serif", textShadow: "0 3px 6px rgba(0,0,0,0.35)",
  });
  document.body.appendChild(cover);
  // Wait two frames so the loading screen actually shows before the heavy building starts.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  try {
    await load();
  } catch (err) {
    showError(err instanceof Error ? `${err.message}\n${err.stack ?? ""}` : String(err));
  }
  cover.remove();
}

if (mode === "islands") {
  launch("Greenmeadow", () => import("./game/Game").then(({ Game }) => new Game(app)));
} else if (mode === "dragon") {
  launch("Dragon Sky", () => import("./dragon/DragonGame").then(({ DragonGame }) => new DragonGame(app)));
} else if (mode === "jets") {
  launch("Sky Aces", () => import("./jets/JetGame").then(({ JetGame }) => new JetGame(app)));
} else if (mode === "castle") {
  launch("Castle Defense", () => import("./castle/CastleGame").then(({ CastleGame }) => new CastleGame(app)));
} else if (mode === "knight") {
  launch("Knight Quest trailer", () => import("./knight/KnightTrailer").then(({ KnightTrailer }) => new KnightTrailer(app)));
} else if (mode === "sprout") {
  launch("Sprout's Sky Garden", () => import("./sprout/SproutGame").then(({ SproutGame }) => new SproutGame(app)));
} else {
  const box = document.createElement("div");
  Object.assign(box.style, {
    position: "fixed", inset: "0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "22px",
    background: "linear-gradient(#3f86c8, #8cc1e2 55%, #d3e6e8)", fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff",
  });
  const title = document.createElement("div");
  title.textContent = "Pick your adventure!";
  Object.assign(title.style, { fontSize: "46px", fontWeight: "900", textShadow: "0 3px 6px rgba(0,0,0,0.35)" });
  box.appendChild(title);
  const row = document.createElement("div");
  Object.assign(row.style, { display: "flex", gap: "26px", flexWrap: "wrap", justifyContent: "center" });
  box.appendChild(row);
  const button = (emoji: string, name: string, what: string, game: string, color: string) => {
    const b = document.createElement("button");
    b.innerHTML = `<div style="font-size:64px">${emoji}</div><div style="font-size:28px;font-weight:900">${name}</div><div style="font-size:16px;opacity:0.9;max-width:240px">${what}</div>`;
    Object.assign(b.style, {
      width: "300px", padding: "22px", borderRadius: "22px", border: "4px solid #fff", background: color, color: "#fff", cursor: "pointer",
      fontFamily: "inherit", boxShadow: "0 8px 20px rgba(0,0,0,0.25)", transition: "transform 0.15s",
    });
    b.onmouseenter = () => (b.style.transform = "scale(1.05)");
    b.onmouseleave = () => (b.style.transform = "");
    b.onclick = () => (location.search = `?game=${game}`);
    row.appendChild(b);
  };
  button("🏝️", "Greenmeadow", "The blocky island adventure: quests, shops, bosses, dragons and the Starfall Isles.", "islands", "#3a9a6a");
  button("🐉", "Dragon Sky", "NEW! Fly your own dragon, breathe fire, pop goblin balloons and rescue 8 dragon eggs.", "dragon", "#c8463a");
  button("✈️", "Sky Aces", "NEW! Fighter jet team battle: 50 vs 50 jets! 10 jets to pick from, Guns, lock-on missiles, and press 1-9 to switch jets.", "jets", "#2a5ad8");
  button("🏰", "Castle Defense", "NEW! Build towers to stop waves of goblins from reaching your castle. Archers, cannons, ice and lightning!", "castle", "#2a5ad8");
  button("🎬", "Knight Quest (trailer)", "NEW! Watch the 1-minute movie trailer for Knight Quest. Turn your sound on!", "knight", "#8a1a2a");
  button("🌱", "Sprout's Sky Garden", "NEW! A 3D platformer. Hop, double jump and stomp across 10 floating worlds.", "sprout", "#ff8a4a");
  document.body.appendChild(box);
}
