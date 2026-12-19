import "./style.css";

// Sprout's Sky Garden starts right away. (The island game is still at ?game=islands.)
const app = document.getElementById("app")!;
if (new URLSearchParams(location.search).get("game") === "islands") {
  import("./game/Game").then(({ Game }) => new Game(app));
} else {
  import("./sprout/SproutGame").then(({ SproutGame }) => new SproutGame(app));
}
