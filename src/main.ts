import "./style.css";
import { showLoadingScreen } from "./loading";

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
window.addEventListener("unhandledrejection", (e) => {
  // Phones and tablets can't lock the mouse (the games try to on a tap): that's not a crash.
  const why = String((e.reason as { message?: string })?.message ?? e.reason);
  if (/pointer ?lock|NotSupportedError|WrongDocumentError/i.test(why) || (e.reason as { name?: string })?.name === "NotSupportedError") return;
  showError(String(e.reason));
});

// Show a loading screen while a game builds its world, so it's never just black.
async function launch(name: string, load: () => Promise<unknown>) {
  const cover = showLoadingScreen(name);
  // Wait two frames so the loading screen actually shows before the heavy building starts.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  try {
    await load();
    sessionStorage.removeItem("reloadedForUpdate");
  } catch (err) {
    // After an update, an old saved copy of this page can ask for game files that no longer exist.
    // Reload once with a fresh address to get the newest version instead of crashing.
    const why = err instanceof Error ? err.message : String(err);
    if (/dynamically imported module|Failed to fetch|Importing a module script failed|error loading dynamically/i.test(why) && !sessionStorage.getItem("reloadedForUpdate")) {
      sessionStorage.setItem("reloadedForUpdate", "1");
      const url = new URL(location.href);
      url.searchParams.set("v", Date.now().toString(36));
      location.replace(url.toString());
      return;
    }
    showError(err instanceof Error ? `${err.message}\n${err.stack ?? ""}` : String(err));
  }
  cover.done();
}

if (mode === "islands") {
  launch("Greenmeadow", () => import("./game/Game").then(({ Game }) => new Game(app)));
} else if (mode === "dragon") {
  launch("Dragon Sky", () => import("./dragon/DragonGame").then(({ DragonGame }) => new DragonGame(app)));
} else if (mode === "jets") {
  launch("Sky Aces", () => import("./jets/JetGame").then(({ JetGame }) => new JetGame(app)));
} else if (mode === "ninja") {
  launch("Ninja Cat", () => import("./ninja/NinjaCat").then(({ NinjaCat }) => new NinjaCat(app)));
} else if (mode === "slimes") {
  launch("Slime Siege", () => import("./slimes/SlimeSiege").then(({ SlimeSiege }) => new SlimeSiege(app)));
} else if (mode === "sprout") {
  launch("Sprout's Sky Garden", () => import("./sprout/SproutGame").then(({ SproutGame }) => new SproutGame(app)));
} else {
  // The game menu is a normal page that scrolls (the games lock the page, but this isn't a game).
  // Scrolling the whole page works on every phone; a scrolling box on a locked page doesn't always.
  for (const el of [document.documentElement, document.body]) Object.assign(el.style, { overflow: "auto", height: "auto", minHeight: "100%" });
  app.style.display = "none";
  document.body.style.background = "linear-gradient(#3f86c8, #8cc1e2 55%, #d3e6e8) fixed";
  const phone = window.matchMedia("(max-width: 700px)").matches;
  const box = document.createElement("div");
  Object.assign(box.style, {
    minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: phone ? "14px" : "22px",
    padding: phone ? "20px 12px 90px" : "28px 16px 40px", boxSizing: "border-box", fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff",
  });
  const title = document.createElement("div");
  title.textContent = "Pick your adventure!";
  Object.assign(title.style, { fontSize: "clamp(30px, 8vw, 46px)", fontWeight: "900", textAlign: "center", textShadow: "0 3px 6px rgba(0,0,0,0.35)" });
  box.appendChild(title);
  const row = document.createElement("div");
  Object.assign(row.style, { display: "flex", gap: phone ? "12px" : "26px", flexWrap: "wrap", justifyContent: "center", width: "100%" });
  box.appendChild(row);
  const games: Array<[string, string, string, string, string]> = [
    ["🏝️", "Greenmeadow", "The blocky island adventure: quests, shops, bosses, dragons and the Starfall Isles.", "islands", "#3a9a6a"],
    ["🐉", "Dragon Sky", "NEW! Fly your own dragon, breathe fire, pop goblin balloons and rescue 8 dragon eggs.", "dragon", "#c8463a"],
    ["✈️", "Sky Aces", "NEW! Fighter jet team battle: 50 vs 50 jets! 10 jets to pick from, guns, lock-on missiles, and press 1-9 to switch jets.", "jets", "#2a5ad8"],
    ["🐱", "Ninja Cat", "NEW! Be a ninja cat with two swords! Sneak past guards, wall jump up castles and beat Shogun Stomp!", "ninja", "#3a2a5a"],
    ["🌱", "Sprout's Sky Garden", "NEW! A 3D platformer. Hop, double jump and stomp across 10 floating worlds.", "sprout", "#ff8a4a"],
    ["🟢", "Slime Siege", "NEW! Tower defense: build archers, cannons, frost and lightning towers to stop the slimes. 10 maps and the King Slime!", "slimes", "#3a8a3a"],
  ];
  for (const [emoji, name, what, game, color] of games) {
    const b = document.createElement("button");
    // On a phone each game is a short wide card (picture on the left), so more of them fit on the screen.
    b.innerHTML = phone
      ? `<div style="font-size:46px;flex-shrink:0">${emoji}</div><div style="text-align:left"><div style="font-size:22px;font-weight:900">${name}</div><div style="font-size:14px;opacity:0.92">${what}</div></div>`
      : `<div style="font-size:64px">${emoji}</div><div style="font-size:28px;font-weight:900">${name}</div><div style="font-size:16px;opacity:0.9;max-width:240px;margin:0 auto">${what}</div>`;
    Object.assign(b.style, {
      width: phone ? "100%" : "300px", maxWidth: phone ? "520px" : "none", padding: phone ? "14px 16px" : "22px", borderRadius: "22px", border: "4px solid #fff",
      background: color, color: "#fff", cursor: "pointer", fontFamily: "inherit", boxShadow: "0 8px 20px rgba(0,0,0,0.25)", transition: "transform 0.15s",
      display: phone ? "flex" : "block", alignItems: "center", gap: "14px", touchAction: "manipulation",
    });
    b.onmouseenter = () => (b.style.transform = "scale(1.05)");
    b.onmouseleave = () => (b.style.transform = "");
    // A new number each time, so a phone never opens an old saved copy of the game.
    b.onclick = () => (location.search = `?game=${game}&v=${Date.now().toString(36)}`);
    row.appendChild(b);
  }
  document.body.appendChild(box);

  // A hint at the bottom while there are more games further down.
  const more = document.createElement("div");
  more.textContent = "⬇ Scroll down for more games ⬇";
  Object.assign(more.style, {
    position: "fixed", left: "50%", bottom: "14px", transform: "translateX(-50%)", padding: "10px 18px", borderRadius: "999px",
    background: "rgba(0,0,0,0.55)", color: "#fff", fontFamily: "'Trebuchet MS', system-ui, sans-serif", fontSize: "16px", fontWeight: "900",
    whiteSpace: "nowrap", pointerEvents: "none", transition: "opacity 0.3s",
  });
  document.body.appendChild(more);
  const checkMore = () => {
    const left = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
    more.style.opacity = left > 40 ? "1" : "0";
  };
  window.addEventListener("scroll", checkMore, { passive: true });
  window.addEventListener("resize", checkMore);
  checkMore();
}
