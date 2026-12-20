import "./style.css";

// Pick a game: the island adventure, Dragon Sky, or Sprout's Sky Garden.
const app = document.getElementById("app")!;
const mode = new URLSearchParams(location.search).get("game");

if (mode === "islands") {
  import("./game/Game").then(({ Game }) => new Game(app));
} else if (mode === "dragon") {
  import("./dragon/DragonGame").then(({ DragonGame }) => new DragonGame(app));
} else if (mode === "pirate") {
  import("./pirate/PirateGame").then(({ PirateGame }) => new PirateGame(app));
} else if (mode === "sprout") {
  import("./sprout/SproutGame").then(({ SproutGame }) => new SproutGame(app));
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
  button("🏝️", "Greenmeadow", "The island adventure: quests, shops, bosses, pets and the Starfall Isles.", "islands", "#3a9a6a");
  button("🐉", "Dragon Sky", "NEW! Fly your own dragon, breathe fire, pop goblin balloons and rescue 8 dragon eggs.", "dragon", "#c8463a");
  button("🏴‍☠️", "Pirate Seas", "NEW! Sail your pirate ship, fire cannons, dig up treasure and fight a giant sea serpent.", "pirate", "#2a7ab8");
  button("🌱", "Sprout's Sky Garden", "NEW! A 3D platformer. Hop, double jump and stomp across 5 floating worlds.", "sprout", "#ff8a4a");
  document.body.appendChild(box);
}
