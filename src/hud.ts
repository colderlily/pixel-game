import { TREASURE } from "./inventory";
import { settings, setCameraMode, setGraphicsMode, type CameraMode, type GraphicsMode } from "./settings";
import { BAR_ITEM_COUNT, POTIONS, INVENTORY_ITEMS, isHandEquipment, type Inventory, type InventoryItemId } from "./inventory";
import { renderItemIcons } from "./render/itemIcons";

export interface HudState {
  hp: number;
  maxHp: number;
  kills: number;
  /** Your level (from finishing quests). */
  level?: number;
  /** Your sword's level (from finishing quests). */
  swordLevel?: number;
  coins?: number;
  clock?: string;
  night?: boolean;
}

// Items opens first; one press of ← from there shows your quests.
export const INVENTORY_PAGES = ["options", "quests", "equipment", "gear", "help", "notes", "birds", "save"] as const;
export type InventoryModalPage = (typeof INVENTORY_PAGES)[number];

const PAGE_TITLES: Record<InventoryModalPage, string> = {
  options: "OPTIONS",
  equipment: "ITEMS",
  gear: "GEAR",
  help: "HOW TO USE",
  quests: "QUESTS",
  notes: "MY NOTES",
  birds: "BIRD JOURNAL",
  save: "SAVE GAME",
};

const HOW_TO_USE = [
  "Pick an item with 1-0 or -, then press SPACE (or click) to use it.",
  "",
  "Sword: tap SPACE to slash from left to right.",
  "   Hold SPACE to charge (the blade glows). Let go when it flashes to SPIN and hit everything around you.",
  "Axe: stand next to a tree and press SPACE to chop it for wood.",
  "Rock: press SPACE to throw it. Pick rocks up with E.",
  "Food: press SPACE to eat and get back 1 heart.",
  "Shield: press C to raise or lower it and block hits.",
  "Armor: select it to put it on.",
  "Fishing Rod: at the pond, wait for bubbles, then press E.",
  "   By the sea (any shore, bridge or pier): press E to cast, then E again when the bobber dips.",
  "Fish: sell at the market with F (4 coins), or hand in for quests.",
  "Wood: craft a bonfire at the crafting table with E (3 wood).",
  "",
  "Birds: walk up to a bird and press E, or press E at the Birdwatch Balcony by the market",
  "   to use the binoculars: arrow keys look around, SPACE shows the photo and facts of a bird on screen, B stops.",
  "   B closes a bird card (and the inventory). Found birds go in your Bird Journal, where you can write your own notes beside them.",
  "   You only earn coins for a bird once you write something about it in the notebook.",
  "   G (or the Notebook slot on your item bar) opens your notebook. Press G again to put it away.",
  "⛏ PICKAXE: Press H to hold it, then SPACE next to a big grey boulder. 3 hits breaks it. You might get up to 3 rocks, or nothing at all.",
  "   Boulders sit outside the old mine and all over the islands, and grow back after a while.",
  "   Really rare: a boulder can have GOLD (20 coins) or an EMERALD (25 coins) inside, with better luck in the cave.",
  "   Watch out for FOOL'S GOLD: it looks like gold but the market only pays 5 coins. Sell them at the market.",
  "🛒 SHOP: Press E by the Market Keeper. Use → and ← to switch between BUY, SELL, UPGRADES and HATS, then tap a slot.",
  "🎩 GEAR: Press P and open the GEAR tab to wear your hats, shoes, armor and trinkets (tap to put on or take off).",
  "🧰 CHESTS: Press E at a chest. Tap one of your items, then an empty chest slot, to put it in (50 slots). Tap a chest item, then your stuff, to take it.",
  "   The OLD MINE: walk into the dark mouth south of the farm to go down into the cave. It has 12 boulders and a chest.",
  "   The PEBBLE MINE: a second mining cave on Pebble Cove (warp there with J). Walk into its dark mouth. It has its own boulders and chest.",
  "🦘 JUMP with SHIFT. 📷 To turn the camera with the mouse, pick it on the OPTIONS tab, then just move the mouse left or right.",
  "⛏ MATERIALS: Boulders give coal, copper, iron and rare crystals. Trees drop apples and feathers. Sea fishing brings up seashells. Skeletons drop bones, spiders drop silk. See them all on the ITEMS page, and sell them at the market.",
  "🗺 WORLD MAP: Press O to see the whole world at once, with a red dot where you are. It shows how many quests and treasure chests you've done in the Meadowlands, Starter Isle, Dragonvale and the Sunset Isles. Press O again to close it.",
  "🗡 SWORD LEVELS: Every 5 quests you finish, your sword levels up and hits 10% harder. Your sword level is in the top left.",
  "⭐ LEVELS: Every 6 quests you finish, you level up! Each level gives you +1 heart, but the monsters get stronger too (more health, and every 5 levels they hit harder). Your level is in the top left.",
  "🐴 HORSE: Finish 11 side quests to earn a horse. Whistle with L to call it and hop on (R hops on or off). It runs a good bit faster than walking. You can whistle any time, even before you have a horse.",
  "🌙 Monsters only come out at night. In the daytime they hide away.",
  "🏅 QUEST REWARDS: Quests give coins and materials. Some teach you moves: Jump Slash (Smith Cinder), Double Jump (Ranger Ash). Bridge Sage gives a Wind Cape to run faster. See them on the GEAR tab.",
  "🏪 GRAND BAZAAR: A big purple shop building in the Starter Village (north of the square). Walk in the door: Trader Tobias, behind the counter, sells supplies, materials, armor sets, every hat, and 6 special upgrades you can only get there (Coin Pouch, Healing Ring, Lumberjack Gloves, Rock Hammer, Racing Saddle, Treasure Compass). It buys your stuff too.",
  "🛡 ARMOR: Armor makes monster hits hurt less (it never stops them). Plain armor: 20% less; Dragon Scale Armor: 65% less; Rainbow Armor: 75% less! Wear it from the GEAR tab (P).",
  "🏘 STARTER VILLAGE: A big village on huge Starter Isle, far to the south. It's first on the warp menu (J). Baker Bea has a shop there, and Chief Oren and Guard Rex have quests.",
  "🌿 MEADOWLANDS: Greenmeadow and the islands around it (Hearth Isle, Harvest Isle, Whisperwood, North Light, South Light, Tidewatch, Crown Isle and Training Isle).",
  "🐉 DRAGON VILLAGE: A big village on Dragon's Rest (warp there with J, under VILLAGES). Dragon Trader Drake sells dragon upgrades, new armor and new hats.",
  "✨ ARMOR SETS: Wear the matching hat with an armor (like Knight Helmet + Chainmail) and hits hurt 15% less on top. The shop tells you which hat goes with which armor.",
  "🐉 DRAGONVALE: The far islands out east, from Frostpeak down to Dragon's Rest, plus Rainbow Isle. Warp there with J (look under DRAGONVALE).",
  "🌅 SUNSET ISLES: Eight islands far, far, FAR away west of Greenmeadow (Cloud Peak, Candy Isle, Jungle Isle, Volcano Isle, Desert Dunes, Crystal Isle, Pirate Cove and Moonlight Isle), plus Sunset Isle with Sunset Village and Shelly's shop. Warp there with J (look under SUNSET ISLES). They have 16 new quests and 6 dungeons!",
  "⭐ STARFALL ISLES: Way up north! Starfall Isle with Starfall Village and Nova's STAR FORGE, plus Meteor Crater, Mithril Peaks, Aurora Glade, Skyreach, Comet Cove, Glacier Gate, Star Peak and Frostfire Isle. 9 dungeons! Warp there with J (look under STARFALL ISLES).",
  "🔷 NEW MATERIALS up north: Mithril, Meteorite, Ice Gem and Star Shard. Mine boulders and beat monsters there to find them. The Star Forge's upgrades, armor and hats cost coins AND materials.",
  "💎 DIAMOND: the rarest ore of all! Any boulder can have one (more often up north), and dungeon chests too. Sell one for 80 coins.",
  "📜 STARFALL QUESTS: 16 new quests on the Starfall Isles, 2 on each island. Some want the new northern materials!",
  "💎 DIAMOND SWORD: at the Star Forge. Sword hits do 8 times the damage! Costs 800 coins + 5 Diamonds + 6 Mithril.",
  "👑 BOSSES live in dungeons, each with 2 little helpers: the Goblin King (GOBLIN KING'S THRONE, Greenmeadow), Orc Warlord (DRAGON'S LAIR), Volcano Wraith (MAGMA DEPTHS) and Frost Giant (FROZEN TOMB, Glacier Gate). Beat one for 300 coins, Diamonds and an extra heart!",
  "🆕 NEW UPGRADES: Gold Finder (2× chest gold) and Heart Locket (+2 hearts) at the Grand Bazaar; Boss Slayer Medal (2× damage to bosses) at Dragon Village; Gem Sense (3× Diamonds when mining) at the Star Forge. Gold is rare: only some chests have any.",
  "🎨 GRAPHICS: the new Painterly look (cel-shading, haze, swaying grass, round trees). Switch back to Classic in Options.",
  "🧗 CLIMBING: keep walking into a house, wall or tree to climb it. 🪂 GLIDING: hold SHIFT while falling from up high to glide. Both use 💪 stamina (the green ring), which fills up again on the ground.",
  "🍳 COOKING: stand by one of your bonfires and press E. 12 recipes, from Crunchy Apple Salad to Rainbow Sushi Roll! Rare fish make the best meals. Eat meals from the ITEMS page.",
  "🐾 PETS: buy one on the PETS page of a shop (Market, Grand Bazaar, Dragon Village, Star Forge). Your strongest pet follows you and fights monsters: Parrot, Wolf, Snow Fox and Baby Dragon!",
  "⛵ ROWBOAT: buy it on the UPGRADES page of the Market, then just walk into the sea to sail!",
  "🏹 BOW: hold it and attack to shoot arrows. The 🪄 Magic Wand upgrade turns them into magic bolts (3× damage).",
  "🐟 RARE FISH: sometimes you catch a rare fish: Golden Trout, Dragon Koi, Sunset Snapper, Frost Pike, or the super rare Rainbow Fish! Sell them for lots of coins.",
  "🗝 SECRET STASHES: some dungeons hide a cracked floor tile. Walk over it to find treasure!",
  "🛋 DECOR: buy decorations on the DECOR page of the Market or Grand Bazaar. They show up inside the houses you build.",
  "🏆 ACHIEVEMENTS: see your badges on the world map (press O).",
  "❄️ It's always snowing on Glacier Gate! Some other islands have things falling that match their names: snow on Frostpeak, stars on Starfall Isle, meteors at Meteor Crater, rain on Cloud Peak, sprinkles on Candy Isle, confetti on Rainbow Isle, and more.",
  "🗺 The map (M) shows just the place you're in: the home islands, Starter Isle, or the far island you warped to.",
  "🌀 WARP STONES: Every island has a glowing purple warp stone. Press J anywhere outside (or press E at a warp stone), then pick any island to warp there. The eight FAR islands (Frostpeak, Whale Rock, Sunstone Isle, Mushroom Marsh, Coral Reef, Lantern Isle, Pebble Cove and Dragon's Rest) are far, far away with no bridges: warping is the only way to get there!",
  "🛍 ISLAND SHOPS: Blacksmith Brann (Frostpeak), Fruit Seller Mango (Sunstone), Potion Brewer Hazel (Mushroom Marsh), Gem Trader Zara (Dragon's Rest) and Wick (Lantern Isle).",
  "🧪 POTIONS: Z = Healing Potion, X = Speed Potion, V = Strength Potion, N = Golden Apple. Or tap Drink on the ITEMS page.",
  "💀 DUNGEONS: Goblin Hollow ★ (Harvest Isle), Spider Den ★★ (Whisperwood) and Bone Crypt ★★★ (Tidewatch). Walk in through the stone gate, beat every monster and the big boss, then open the treasure chest for lots of gold. Every chest (in dungeons and houses) fills up with new treasure every 3 minutes!",
  "🎯 TRAINING ISLE: South of Greenmeadow (3 bridges lead there). Hit the straw dummies with your sword, axe or pickaxe to practice. They never fight back, and no monsters go there.",
  "🏠 BUILD A HOUSE: With 50 rocks (stone house) or 50 wood (wooden house), stand on open ground and press U. It goes up just north of you.",
  "   Your house has two floors: take the stairs inside up to the loft, then press E at the loft door to step out onto the balcony (E at the balcony door goes back in).",
  "   Some village houses have two floors: climb the stairs on the side to the balcony, and the loft inside.",
  "   Skeletons burn up in the sun unless they're in the shade, and rise again at night.",
  "",
  "E talk / open / pick up · P inventory · K save · M map · O world map · wheel zoom",
].join("\n");

export interface InventoryModalState {
  visible: boolean;
  page: InventoryModalPage;
  inventory: Inventory;
  coins: number;
  selectedIndex: number;
  armorEquipped: boolean;
  shieldRaised: boolean;
  saveStatus: string;
  /** One line per quest, already worded for the player. */
  quests: string[];
  birdJournal: BirdJournal;
  gear: GearView;
}

/** One thing you can wear or switch on, on the Gear page. */
export interface GearItem {
  /** Sent to the gear handler when tapped. */
  key: string;
  label: string;
  emoji?: string;
  icon?: string;
  on: boolean;
  note: string;
}

export interface GearView {
  sections: Array<{ title: string; items: GearItem[]; empty: string }>;
}

let gearHandler: ((key: string) => void) | null = null;

/** Called when a piece of gear is tapped on the Gear page. */
export function setGearHandler(handler: (key: string) => void) {
  gearHandler = handler;
}

/** Gear page: tap hats, shoes, armor and trinkets to put them on or take them off. */
function drawGearPage(content: HTMLDivElement, gear: GearView) {
  const key = "gear:" + JSON.stringify(gear);
  if (content.dataset.page === key) return;
  content.dataset.page = key;
  content.replaceChildren();
  const intro = document.createElement("div");
  intro.textContent = "Tap something to wear it or take it off. Buy more hats, shoes and trinkets at the market.";
  Object.assign(intro.style, { color: "#d8ccaa", marginBottom: "12px" });
  content.appendChild(intro);
  for (const section of gear.sections) {
    const heading = document.createElement("div");
    heading.textContent = section.title;
    Object.assign(heading.style, { color: "#ffe08a", fontWeight: "bold", margin: "10px 0 6px" });
    content.appendChild(heading);
    const row = document.createElement("div");
    Object.assign(row.style, { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(104px, 1fr))", gap: "8px" });
    for (const item of section.items) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.title = item.note;
      Object.assign(cell.style, {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "2px",
        padding: "6px 4px",
        border: `2px solid ${item.on ? "#9fe6a0" : "#756447"}`,
        borderRadius: "4px",
        background: item.on ? "#2f4a34" : "#232a26",
        color: "#fff2b3",
        fontFamily: "monospace",
        fontSize: "12px",
        cursor: "pointer",
      });
      if (item.icon) {
        const img = document.createElement("img");
        img.src = item.icon;
        img.alt = "";
        Object.assign(img.style, { width: "40px", height: "40px", objectFit: "contain" });
        cell.appendChild(img);
      } else {
        const emoji = document.createElement("span");
        emoji.textContent = item.emoji ?? "";
        Object.assign(emoji.style, { fontSize: "28px", lineHeight: "40px", height: "40px" });
        cell.appendChild(emoji);
      }
      const name = document.createElement("span");
      name.textContent = item.label;
      Object.assign(name.style, { fontWeight: "bold", textAlign: "center" });
      const state = document.createElement("span");
      state.textContent = item.on ? "✓ Wearing" : "Tap to wear";
      Object.assign(state.style, { color: item.on ? "#9fe6a0" : "#b8aa87", fontSize: "10px" });
      const note = document.createElement("span");
      note.textContent = item.note;
      Object.assign(note.style, { color: "#9a947c", fontSize: "10px", textAlign: "center" });
      cell.append(name, state, note);
      cell.addEventListener("click", () => {
        gearHandler?.(item.key);
        content.dataset.page = "";
      });
      row.appendChild(cell);
    }
    content.appendChild(row);
    if (!section.items.length) {
      const empty = document.createElement("div");
      empty.textContent = section.empty;
      Object.assign(empty.style, { color: "#9a947c" });
      content.appendChild(empty);
    }
  }
}

export interface BirdJournalEntry {
  id: string;
  found: boolean;
  /** Name (or ??? if not found yet). */
  title: string;
  /** A fact once found, a hint until then. */
  detail: string;
  /** The player's own note. */
  note: string;
}

export interface BirdJournal {
  header: string;
  entries: BirdJournalEntry[];
}

/** Item pictures, shared by the item bar and the inventory screen. */
let itemIconUrls: Partial<Record<InventoryItemId, string>> = {};

/** The item bar's picture of an item (for other screens like the shop). */
export function getItemIconUrl(id: InventoryItemId): string | undefined {
  return itemIconUrls[id];
}
/** What the items page was last drawn from, so it is only rebuilt when something changes. */
let drawnItemsKey = "";

/** The Armor & Weapons page: a card for every item with its picture, how many you have, and its status. */
function drawItemsPage(content: HTMLDivElement, state: InventoryModalState) {
  const selectedItem = INVENTORY_ITEMS[state.selectedIndex]?.id;
  const items = INVENTORY_ITEMS.map((item) => {
    // The item in your hand, and armor you're wearing, aren't in the bag but are still yours.
    const holding = selectedItem === item.id && isHandEquipment(item.id);
    const wearing = item.id === "armor" && state.armorEquipped;
    const count = state.inventory[item.id] + (holding || wearing ? 1 : 0);
    const status = wearing
      ? "WORN"
      : item.id === "shield" && (holding || state.inventory.shield > 0)
        ? holding ? `IN HAND · ${state.shieldRaised ? "RAISED" : "lowered"} (C)` : `${state.shieldRaised ? "RAISED" : "lowered"} (C)`
        : holding
          ? "IN HAND"
          : selectedItem === item.id
            ? "SELECTED"
            : "";
    return { id: item.id, label: item.label, count, status };
  });
  const birdsFound = state.birdJournal.entries.filter((e) => e.found).length;
  const birdsTotal = state.birdJournal.entries.length;
  const key = `${state.coins}|${birdsFound}|${items.map((i) => `${i.id}:${i.count}:${i.status}`).join(",")}`;
  if (key === drawnItemsKey && content.dataset.page === "equipment") return;
  drawnItemsKey = key;
  content.dataset.page = "equipment";
  content.replaceChildren();
  const coins = document.createElement("div");
  coins.textContent = `🪙 Coins: ${state.coins}`;
  Object.assign(coins.style, { fontWeight: "bold", color: "#ffe08a", marginBottom: "4px" });
  // How many kinds of birds there are, and how many you've found.
  const birds = document.createElement("div");
  birds.textContent = `🐦 Bird species found: ${birdsFound} of ${birdsTotal}${birdsFound === birdsTotal ? " ★ You found them all!" : ` (${birdsTotal - birdsFound} left to find)`}`;
  Object.assign(birds.style, { fontWeight: "bold", color: "#9fe6a0", marginBottom: "10px" });
  const grid = document.createElement("div");
  Object.assign(grid.style, { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: "8px" });
  for (const item of items) {
    const cell = document.createElement("div");
    const active = item.status !== "";
    Object.assign(cell.style, {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "2px",
      padding: "8px 4px",
      background: active ? "#3b5a3a" : "#24332c",
      border: `2px solid ${active ? "#ffe08a" : "#4f5f4f"}`,
      borderRadius: "6px",
      opacity: item.count > 0 ? "1" : "0.5",
    });
    const url = itemIconUrls[item.id];
    if (url) {
      const icon = document.createElement("img");
      icon.src = url;
      icon.alt = "";
      Object.assign(icon.style, { width: "48px", height: "48px" });
      cell.appendChild(icon);
    }
    const name = document.createElement("div");
    name.textContent = item.label;
    name.style.fontSize = "0.8em";
    const count = document.createElement("div");
    count.textContent = `× ${item.count}`;
    Object.assign(count.style, { fontSize: "1.4em", fontWeight: "bold", color: item.count > 0 ? "#fffbe3" : "#9a9a8a" });
    cell.append(name, count);
    if (item.status) {
      const status = document.createElement("div");
      status.textContent = item.status;
      Object.assign(status.style, { fontSize: "0.7em", color: "#9fe6a0" });
      cell.appendChild(status);
    }
    // Potions: tap to drink (or press their key).
    const potion = POTIONS[item.id];
    if (potion && item.count > 0) {
      const drink = document.createElement("button");
      drink.type = "button";
      drink.textContent = `${item.id === "goldenApple" ? "Eat" : "Drink"} (${potion.key})`;
      drink.title = potion.what;
      Object.assign(drink.style, { marginTop: "3px", padding: "2px 8px", border: "2px solid #9fe6ff", borderRadius: "4px", background: "#1f3a4a", color: "#dff4ff", fontFamily: "monospace", cursor: "pointer" });
      drink.addEventListener("click", () => itemUseHandler?.(item.id));
      cell.appendChild(drink);
    }
    grid.appendChild(cell);
  }
  content.append(coins, birds, grid);
}

let birdNoteHandler: ((id: string, text: string) => void) | null = null;
let pageHandler: ((page: InventoryModalPage) => void) | null = null;
let modalTabs: HTMLDivElement | null = null;
const tabButtons = new Map<InventoryModalPage, HTMLButtonElement>();

/** Called when the player clicks one of the inventory's page tabs. */
/** Options page: how the camera works, and the controls for jumping. */
function drawOptionsPage(content: HTMLDivElement) {
  const key = `options:${settings.camera}:${settings.graphics}`;
  if (content.dataset.page === key) return;
  content.dataset.page = key;
  content.replaceChildren();
  const heading = (text: string) => {
    const h = document.createElement("div");
    h.textContent = text;
    Object.assign(h.style, { color: "#ffe08a", fontWeight: "bold", margin: "4px 0 8px" });
    content.appendChild(h);
  };
  const note = (text: string) => {
    const p = document.createElement("div");
    p.textContent = text;
    Object.assign(p.style, { color: "#d8ccaa", margin: "6px 0 14px", whiteSpace: "pre-wrap" });
    content.appendChild(p);
  };
  heading("📷 CAMERA");
  const row = document.createElement("div");
  Object.assign(row.style, { display: "flex", gap: "10px", flexWrap: "wrap" });
  const choices: Array<[CameraMode, string]> = [
    ["fixed", "Fixed (always looks north)"],
    ["mouse", "Turn with the mouse"],
  ];
  for (const [mode, label] of choices) {
    const button = document.createElement("button");
    button.type = "button";
    const on = settings.camera === mode;
    button.textContent = `${on ? "● " : "○ "}${label}`;
    Object.assign(button.style, {
      padding: "8px 14px",
      border: "2px solid #ffe08a",
      borderRadius: "4px",
      background: on ? "#ffe08a" : "#2c3b34",
      color: on ? "#1d2924" : "#fff2b3",
      fontFamily: "monospace",
      fontSize: "13px",
      cursor: "pointer",
    });
    button.addEventListener("click", () => {
      setCameraMode(mode);
      content.dataset.page = "";
      drawOptionsPage(content);
    });
    row.appendChild(button);
  }
  content.appendChild(row);
  note(
    settings.camera === "mouse"
      ? "Just move the mouse left or right to turn the camera. No need to hold a button!\nRest the mouse at the left or right edge of the screen to keep turning.\nW always walks the way the camera is looking. Inside buildings the camera stays fixed."
      : "The camera always faces north, like before. W walks north.",
  );
  heading("🎨 GRAPHICS");
  const gRow = document.createElement("div");
  Object.assign(gRow.style, { display: "flex", gap: "10px", flexWrap: "wrap" });
  const looks: Array<[GraphicsMode, string]> = [
    ["painterly", "Painterly (cel-shaded, hazy, swaying grass)"],
    ["classic", "Classic (the original look)"],
  ];
  for (const [mode, label] of looks) {
    const button = document.createElement("button");
    button.type = "button";
    const on = settings.graphics === mode;
    button.textContent = `${on ? "● " : "○ "}${label}`;
    Object.assign(button.style, {
      padding: "8px 14px",
      border: "2px solid #ffe08a",
      borderRadius: "4px",
      background: on ? "#ffe08a" : "#2c3b34",
      color: on ? "#1d2924" : "#fff2b3",
      fontFamily: "monospace",
      fontSize: "13px",
      cursor: "pointer",
    });
    button.addEventListener("click", () => {
      if (settings.graphics === mode) return;
      setGraphicsMode(mode);
      // The whole world is drawn again in the new look.
      window.location.reload();
    });
    gRow.appendChild(button);
  }
  content.appendChild(gRow);
  note("Changing the look reloads the game (your progress is saved first).");
  heading("🦘 JUMP");
  note("Press SHIFT to jump.");
}

export function setInventoryPageHandler(handler: (page: InventoryModalPage) => void) {
  pageHandler = handler;
}
/** What the journal page was last drawn from, so typing in a note isn't interrupted by redraws. */
let drawnJournalKey = "";

let itemUseHandler: ((id: InventoryItemId) => void) | null = null;
/** Called when a potion's Drink button is tapped on the ITEMS page. */
export function setItemUseHandler(handler: (id: InventoryItemId) => void) {
  itemUseHandler = handler;
}

/** Called whenever the player edits a note in the Bird Journal. */
export function setBirdNoteHandler(handler: (id: string, text: string) => void) {
  birdNoteHandler = handler;
}

let notePopup: HTMLDivElement | undefined;
let closeNotePopupKeys: ((event: KeyboardEvent) => void) | undefined;

function closeNotePopup() {
  notePopup?.remove();
  notePopup = undefined;
  if (closeNotePopupKeys) window.removeEventListener("keydown", closeNotePopupKeys, true);
  closeNotePopupKeys = undefined;
}

/** A big box showing what you wrote about a bird, like reading a page of your notebook. */
function showNotePopup(title: string, text: string) {
  closeNotePopup();
  const cover = document.createElement("div");
  Object.assign(cover.style, {
    position: "fixed",
    inset: "0",
    zIndex: "100001",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(0,0,0,0.6)",
  });
  const page = document.createElement("div");
  Object.assign(page.style, {
    position: "relative",
    width: "min(90vw, 520px)",
    maxHeight: "80vh",
    overflow: "auto",
    boxSizing: "border-box",
    padding: "18px 22px 16px 30px",
    background: "repeating-linear-gradient(#f6efd6 0, #f6efd6 27px, #a9c4e0 27px, #a9c4e0 28px)",
    border: "3px solid #b8a06a",
    borderLeft: "14px solid #8a5a32",
    borderRadius: "6px",
    boxShadow: "0 8px 30px rgba(0,0,0,.6)",
    color: "#2a3a6a",
    fontFamily: "'Comic Sans MS', 'Segoe Print', cursive, monospace",
  });
  const heading = document.createElement("div");
  heading.textContent = `📖 ${title}`;
  Object.assign(heading.style, { fontSize: "20px", fontWeight: "bold", color: "#7a4a22", lineHeight: "28px", marginBottom: "6px" });
  const body = document.createElement("div");
  body.textContent = text.trim() || "You haven't written anything about this bird yet.";
  Object.assign(body.style, { fontSize: "17px", lineHeight: "28px", whiteSpace: "pre-wrap", wordBreak: "break-word", fontStyle: text.trim() ? "normal" : "italic" });
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Close (Esc)";
  Object.assign(close.style, {
    display: "block",
    margin: "16px auto 0",
    padding: "6px 16px",
    border: "2px solid #8a5a32",
    borderRadius: "4px",
    background: "#8a5a32",
    color: "#fff6dc",
    fontFamily: "monospace",
    fontWeight: "bold",
    cursor: "pointer",
  });
  close.addEventListener("click", closeNotePopup);
  page.append(heading, body, close);
  cover.appendChild(page);
  // Tap outside the page to close it too.
  cover.addEventListener("click", (event) => {
    if (event.target === cover) closeNotePopup();
  });
  // While it's open, Esc (or B) only closes this box, not the whole journal.
  closeNotePopupKeys = (event: KeyboardEvent) => {
    if (event.key === "Escape" || event.code === "KeyB" || event.code === "KeyG" || event.code === "KeyP") {
      event.preventDefault();
      event.stopPropagation();
      closeNotePopup();
    }
  };
  window.addEventListener("keydown", closeNotePopupKeys, true);
  document.body.appendChild(cover);
  notePopup = cover;
}

/** Bird Journal page: each bird and its facts (your notes are on the MY NOTES page). */
function drawBirdJournal(content: HTMLDivElement, journal: BirdJournal) {
  const key = journal.header + journal.entries.map((e) => `${e.id}:${e.found}`).join(",");
  if (key === drawnJournalKey && content.dataset.page === "birds") return;
  drawnJournalKey = key;
  content.dataset.page = "birds";
  content.replaceChildren();
  const header = document.createElement("div");
  header.textContent = journal.header;
  header.style.marginBottom = "10px";
  content.appendChild(header);
  const list = document.createElement("div");
  Object.assign(list.style, { display: "grid", gap: "8px", lineHeight: "1.4" });
  for (const entry of journal.entries) {
    const info = document.createElement("div");
    const title = document.createElement("div");
    title.textContent = `${entry.found ? "✓" : "?"} ${entry.title}`;
    Object.assign(title.style, { fontWeight: "bold", color: entry.found ? "#ffe08a" : "#9a9a8a" });
    const detail = document.createElement("div");
    detail.textContent = entry.detail;
    Object.assign(detail.style, { fontSize: "0.85em", color: entry.found ? "#fffbe3" : "#9a9a8a", whiteSpace: "pre-line" });
    info.append(title, detail);
    list.appendChild(info);
  }
  content.appendChild(list);
}

let drawnNotesKey = "";
/** The note whose Delete button was tapped once ("tap again to delete"). */
let deleteAsked = "";

/** MY NOTES page: every note you've written about a bird. Read it big, or delete it. */
function drawNotesPage(content: HTMLDivElement, journal: BirdJournal) {
  const notes = journal.entries.filter((e) => e.found && e.note.trim());
  const key = JSON.stringify([notes.map((e) => [e.id, e.note]), deleteAsked]);
  if (key === drawnNotesKey && content.dataset.page === "notes") return;
  drawnNotesKey = key;
  content.dataset.page = "notes";
  content.replaceChildren();
  const header = document.createElement("div");
  header.textContent = notes.length
    ? `📝 Your notes (${notes.length}). Tap Read to see one big, or Delete to throw it away. D or → goes back to the Bird Journal.`
    : "📝 You haven't written any notes yet. When you find a bird, write about it on the notebook page next to its picture. D or → goes back to the Bird Journal.";
  header.style.marginBottom = "12px";
  content.appendChild(header);
  const button = (text: string, color: string) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    Object.assign(b.style, {
      padding: "4px 10px",
      border: `2px solid ${color}`,
      borderRadius: "4px",
      background: "#2a2a22",
      color,
      fontFamily: "monospace",
      fontWeight: "bold",
      cursor: "pointer",
    });
    return b;
  };
  for (const entry of notes) {
    const card = document.createElement("div");
    Object.assign(card.style, {
      margin: "0 0 10px",
      padding: "8px 10px 8px 14px",
      background: "repeating-linear-gradient(#f6efd6 0, #f6efd6 21px, #a9c4e0 21px, #a9c4e0 22px)",
      border: "2px solid #b8a06a",
      borderLeft: "8px solid #8a5a32",
      borderRadius: "4px",
      color: "#2a3a6a",
    });
    const title = document.createElement("div");
    title.textContent = entry.title;
    Object.assign(title.style, { fontWeight: "bold", color: "#7a4a22", lineHeight: "22px" });
    const preview = document.createElement("div");
    const text = entry.note.trim();
    preview.textContent = text.length > 120 ? `${text.slice(0, 120)}…` : text;
    Object.assign(preview.style, { fontFamily: "'Comic Sans MS', 'Segoe Print', cursive, monospace", lineHeight: "22px", whiteSpace: "pre-wrap", wordBreak: "break-word" });
    const row = document.createElement("div");
    Object.assign(row.style, { display: "flex", gap: "8px", marginTop: "6px" });
    const read = button("📖 Read", "#ffe08a");
    read.addEventListener("click", () => showNotePopup(entry.title, entry.note));
    const asked = deleteAsked === entry.id;
    const del = button(asked ? "🗑 Tap again to delete" : "🗑 Delete", asked ? "#ff8a7a" : "#e0a090");
    del.addEventListener("click", () => {
      if (deleteAsked === entry.id) {
        deleteAsked = "";
        birdNoteHandler?.(entry.id, "");
      } else {
        deleteAsked = entry.id;
      }
      drawnNotesKey = "";
      entry.note = deleteAsked === "" ? "" : entry.note;
      drawNotesPage(content, journal);
    });
    row.append(read, del);
    card.append(title, preview, row);
    content.appendChild(card);
  }
}

export interface HudLineOptions {
  x: number;
  y: number;
  originX?: number;
  originY?: number;
  fontSize?: number;
  color?: string;
  background?: string;
  padding?: number;
  maxWidth?: number;
  align?: "left" | "center" | "right";
}

interface LineEntry {
  el: HTMLDivElement;
  options: Required<HudLineOptions>;
}

const DEFAULTS: Required<HudLineOptions> = {
  x: 0,
  y: 0,
  originX: 0,
  originY: 0,
  fontSize: 10,
  color: "#ffffff",
  background: "transparent",
  padding: 0,
  maxWidth: 0,
  align: "left",
};

let root: HTMLDivElement | null = null;
let currentCanvas: HTMLCanvasElement | null = null;
const BASE_WIDTH = 800;
const BASE_HEIGHT = 600;
const lines = new Map<string, LineEntry>();
let inventoryBar: HTMLDivElement | null = null;
/** How far the item bar sits above the bottom of the screen (in 800×600 HUD units). */
const BAR_LIFT = 44;
let inventorySlots: HTMLDivElement[] = [];
let inventoryKeys: HTMLSpanElement[] = [];
let inventoryLabels: HTMLSpanElement[] = [];
let inventorySelectHandler: ((index: number) => void) | null = null;
let inventoryModal: HTMLDivElement | null = null;
let modalPanel: HTMLDivElement | null = null;
let modalTitle: HTMLHeadingElement | null = null;
let modalContent: HTMLDivElement | null = null;
let modalFooter: HTMLDivElement | null = null;
let modalSaveButton: HTMLButtonElement | null = null;
let modalSaveStatus: HTMLDivElement | null = null;
let modalSaveHandler: (() => string) | null = null;
let modalCloseHandler: (() => void) | null = null;
let hudSuppressed = false;

export function initHud(canvas: HTMLCanvasElement) {
  if (root) return;
  currentCanvas = canvas;

  root = document.createElement("div");
  root.id = "dom-hud";
  Object.assign(root.style, {
    position: "fixed",
    pointerEvents: "none",
    zIndex: "100000",
    fontFamily: "monospace",
  });
  document.body.appendChild(root);
  createInventoryBar();
  createInventoryModal();

  window.addEventListener("resize", syncLayout);
  syncLayout();
}

// The HUD is laid out on an 800x600 page, fitted (and centred) inside the canvas.
function getScale(): number {
  if (!currentCanvas) return 1;
  const rect = currentCanvas.getBoundingClientRect();
  return Math.min(rect.width / BASE_WIDTH, rect.height / BASE_HEIGHT);
}

function syncLayout() {
  if (!root || !currentCanvas) return;
  const rect = currentCanvas.getBoundingClientRect();
  const scale = getScale();
  const width = BASE_WIDTH * scale;
  const height = BASE_HEIGHT * scale;
  root.style.left = `${rect.left + (rect.width - width) / 2}px`;
  root.style.top = `${rect.top + (rect.height - height) / 2}px`;
  root.style.width = `${width}px`;
  root.style.height = `${height}px`;

  for (const entry of lines.values()) applyLine(entry, scale);
  if (inventoryBar) {
    Object.assign(inventoryBar.style, {
      left: `${8 * scale}px`,
      right: `${8 * scale}px`,
      // Raised off the very bottom, so a computer's app bar (like a Chromebook shelf) can't cover it.
      bottom: `${BAR_LIFT * scale}px`,
      height: `${46 * scale}px`,
      gap: `${3 * scale}px`,
      padding: `${3 * scale}px`,
    });
    for (const label of inventoryLabels) {
      label.style.fontSize = `${Math.max(7, 8 * scale)}px`;
    }
    for (const key of inventoryKeys) {
      key.style.fontSize = `${Math.max(6, 6 * scale)}px`;
    }
  }
  if (modalTitle) modalTitle.style.fontSize = `${Math.max(18, 24 * scale)}px`;
  if (modalContent) modalContent.style.fontSize = `${Math.max(12, 16 * scale)}px`;
  if (modalFooter) modalFooter.style.fontSize = `${Math.max(10, 12 * scale)}px`;
  if (modalSaveButton) modalSaveButton.style.fontSize = `${Math.max(12, 16 * scale)}px`;
}

function createInventoryBar() {
  if (!root || inventoryBar) return;

  inventoryBar = document.createElement("div");
  inventoryBar.setAttribute("aria-label", "Inventory items");
  Object.assign(inventoryBar.style, {
    position: "absolute",
    boxSizing: "border-box",
    display: "grid",
    gridTemplateColumns: `repeat(${BAR_ITEM_COUNT + 1}, minmax(0, 1fr))`,
    background: "rgba(18, 15, 26, 0.96)",
    border: "1px solid #d7c994",
    borderRadius: "4px",
    pointerEvents: "auto",
  });

  inventorySlots = [];
  inventoryKeys = [];
  inventoryLabels = [];
  const icons = renderItemIcons(INVENTORY_ITEMS.map((item) => item.id));
  itemIconUrls = icons;
  for (const [index, item] of INVENTORY_ITEMS.slice(0, BAR_ITEM_COUNT).entries()) {
    const slot = document.createElement("div");
    Object.assign(slot.style, {
      minWidth: "0",
      position: "relative",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      border: "1px solid #756447",
      borderRadius: "2px",
      color: "#fff2b3",
      fontFamily: "monospace",
      lineHeight: "1.2",
      overflow: "hidden",
      cursor: "pointer",
      display: "flex",
    });
    slot.tabIndex = 0;
    slot.setAttribute("role", "button");
    slot.setAttribute("aria-label", `Select ${item.label} with ${index === 9 ? "0" : index === 10 ? "-" : index === 11 ? "H" : "a click"}`);
    slot.addEventListener("click", () => inventorySelectHandler?.(index));
    slot.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        inventorySelectHandler?.(index);
      }
    });

    const key = document.createElement("span");
    key.textContent = index === 9 ? "0" : index === 10 ? "-" : index === 11 ? "H" : index < 9 ? String(index + 1) : "";
    Object.assign(key.style, {
      position: "absolute",
      left: "2px",
      top: "1px",
      color: "#b8aa87",
      fontSize: "6px",
    });

    const label = document.createElement("span");
    label.textContent = item.label;
    Object.assign(label.style, {
      maxWidth: "100%",
      whiteSpace: "nowrap",
      overflow: "hidden",
    });

    const iconUrl = icons[item.id];
    if (iconUrl) {
      const icon = document.createElement("img");
      icon.src = iconUrl;
      icon.alt = "";
      icon.draggable = false;
      Object.assign(icon.style, { height: "62%", maxWidth: "90%", objectFit: "contain", pointerEvents: "none" });
      slot.append(key, icon, label);
    } else {
      slot.append(key, label);
    }
    if (TREASURE.has(item.id)) {
      // Gold and gems show how many you have.
      const count = document.createElement("span");
      Object.assign(count.style, { position: "absolute", right: "2px", top: "1px", color: "#ffe08a", fontSize: "8px", fontWeight: "bold" });
      slot.appendChild(count);
      treasureCounts.set(index, { slot, count });
    }
    inventoryBar.appendChild(slot);
    inventorySlots.push(slot);
    inventoryKeys.push(key);
    inventoryLabels.push(label);
  }

  // The notebook (Bird Journal), opened with G.
  const notebook = document.createElement("div");
  Object.assign(notebook.style, {
    minWidth: "0",
    position: "relative",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid #756447",
    borderRadius: "2px",
    color: "#fff2b3",
    fontFamily: "monospace",
    lineHeight: "1.2",
    overflow: "hidden",
    cursor: "pointer",
  });
  notebook.tabIndex = 0;
  notebook.setAttribute("role", "button");
  notebook.setAttribute("aria-label", "Open your notebook with G");
  notebook.addEventListener("click", () => notebookHandler?.());
  const gKey = document.createElement("span");
  gKey.textContent = "G";
  Object.assign(gKey.style, { position: "absolute", left: "2px", top: "1px", color: "#b8aa87", fontSize: "6px" });
  const book = document.createElement("img");
  book.src = drawNotebookIcon();
  book.alt = "";
  book.draggable = false;
  Object.assign(book.style, { height: "62%", maxWidth: "90%", objectFit: "contain", pointerEvents: "none" });
  const bookLabel = document.createElement("span");
  bookLabel.textContent = "Notebook";
  Object.assign(bookLabel.style, { maxWidth: "100%", whiteSpace: "nowrap", overflow: "hidden" });
  notebook.append(gKey, book, bookLabel);
  inventoryBar.appendChild(notebook);
  inventoryKeys.push(gKey);
  inventoryLabels.push(bookLabel);

  root.appendChild(inventoryBar);
}

let notebookHandler: (() => void) | null = null;

/** Called when the notebook slot on the item bar is clicked. */
export function setNotebookHandler(handler: () => void) {
  notebookHandler = handler;
}

/** A little brown notebook with ruled pages, for the item bar. */
function drawNotebookIcon(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#8a5a32";
  ctx.fillRect(12, 8, 40, 50);
  ctx.fillStyle = "#f6efd6";
  ctx.fillRect(18, 11, 31, 44);
  ctx.fillStyle = "#a9c4e0";
  for (let y = 18; y < 52; y += 6) ctx.fillRect(21, y, 25, 1);
  ctx.fillStyle = "#5b3a22";
  ctx.fillRect(12, 8, 6, 50);
  ctx.fillStyle = "#2a3a6a";
  ctx.fillRect(23, 24, 14, 2);
  ctx.fillRect(23, 30, 18, 2);
  return canvas.toDataURL();
}

const treasureCounts = new Map<number, { slot: HTMLDivElement; count: HTMLSpanElement }>();

export function updateInventoryBar(selectedIndex: number, inventory?: Inventory) {
  if (!inventoryBar) return;
  if (inventory) {
    for (const [index, { slot, count }] of treasureCounts) {
      const n = inventory[INVENTORY_ITEMS[index].id];
      const text = n > 0 ? `×${n}` : "";
      if (count.textContent !== text) count.textContent = text;
      const opacity = n > 0 ? "1" : "0.35";
      if (slot.style.opacity !== opacity) slot.style.opacity = opacity;
    }
  }
  inventorySlots.forEach((slot, index) => {
    slot.style.borderColor = index === selectedIndex ? "#ffe08a" : "#756447";
    slot.style.background = index === selectedIndex ? "#3d3825" : "transparent";
  });
}

export function setInventorySelectHandler(handler: ((index: number) => void) | null) {
  inventorySelectHandler = handler;
}

function createInventoryModal() {
  if (!root || inventoryModal) return;

  inventoryModal = document.createElement("div");
  Object.assign(inventoryModal.style, {
    position: "absolute",
    inset: "0",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    padding: "4%",
    background: "rgba(8, 12, 16, 0.96)",
    color: "#fff2b3",
    pointerEvents: "auto",
    zIndex: "2",
    fontFamily: "monospace",
  });

  modalPanel = document.createElement("div");
  Object.assign(modalPanel.style, {
    width: "min(100%, 720px)",
    height: "min(100%, 500px)",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "4%",
    gap: "4%",
    background: "#1d2924",
    border: "3px solid #d7c994",
    borderRadius: "8px",
    boxShadow: "0 0 0 3px #10151a",
    textAlign: "center",
  });

  modalTitle = document.createElement("h1");
  Object.assign(modalTitle.style, {
    margin: "0",
    color: "#ffe08a",
  });

  // Page tabs: click one, or use the arrow keys.
  modalTabs = document.createElement("div");
  Object.assign(modalTabs.style, { display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "6px" });
  for (const page of INVENTORY_PAGES) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.textContent = PAGE_TITLES[page];
    Object.assign(tab.style, { padding: "5px 10px", border: "2px solid #d7c994", borderRadius: "4px", fontFamily: "monospace", fontWeight: "bold", cursor: "pointer" });
    tab.addEventListener("click", () => pageHandler?.(page));
    tabButtons.set(page, tab);
    modalTabs.appendChild(tab);
  }

  modalContent = document.createElement("div");
  Object.assign(modalContent.style, {
    width: "100%",
    flex: "1",
    overflow: "auto",
    whiteSpace: "pre-line",
    lineHeight: "1.8",
    color: "#fff2b3",
  });

  modalSaveButton = document.createElement("button");
  modalSaveButton.type = "button";
  modalSaveButton.textContent = "SAVE GAME";
  Object.assign(modalSaveButton.style, {
    display: "none",
    padding: "10px 24px",
    border: "2px solid #ffe08a",
    borderRadius: "4px",
    background: "#4b6b3c",
    color: "#fffbe3",
    fontFamily: "monospace",
    fontWeight: "bold",
    cursor: "pointer",
  });
  modalSaveButton.addEventListener("click", () => {
    if (modalSaveStatus) {
      modalSaveStatus.textContent = modalSaveHandler?.() ?? "Saving is unavailable.";
    }
  });

  modalSaveStatus = document.createElement("div");
  modalSaveStatus.style.color = "#d5d4c3";

  modalFooter = document.createElement("div");
  Object.assign(modalFooter.style, {
    color: "#c5c6b7",
  });
  modalFooter.textContent = "";

  modalPanel.append(modalTitle, modalTabs, modalContent, modalSaveButton, modalSaveStatus, modalFooter);
  inventoryModal.appendChild(modalPanel);
  inventoryModal.addEventListener("click", (event) => {
    if (event.target === inventoryModal) modalCloseHandler?.();
  });
  root.appendChild(inventoryModal);
}

export function setSaveStatusText(text: string) {
  if (modalSaveStatus) modalSaveStatus.textContent = text;
}

export function setInventoryModalHandlers(onSave: () => string, onClose: () => void) {
  modalSaveHandler = onSave;
  modalCloseHandler = onClose;
}

export function updateInventoryModal(state: InventoryModalState) {
  if (
    !inventoryModal ||
    !modalTitle ||
    !modalContent ||
    !modalSaveButton ||
    !modalSaveStatus
  ) {
    return;
  }

  inventoryModal.style.display = state.visible ? "flex" : "none";
  // Closing the inventory while typing a note: give the keyboard back to the game.
  const active = document.activeElement;
  if (!state.visible && active instanceof HTMLElement && inventoryModal.contains(active)) active.blur();
  if (hudSuppressed !== state.visible) {
    hudSuppressed = state.visible;
    for (const entry of lines.values()) entry.el.style.visibility = hudSuppressed ? "hidden" : "visible";
    if (inventoryBar) inventoryBar.style.visibility = hudSuppressed ? "hidden" : "visible";
  }

  modalTitle.textContent = PAGE_TITLES[state.page];
  for (const [page, tab] of tabButtons) {
    const current = page === state.page;
    tab.style.background = current ? "#ffe08a" : "#2c3b34";
    tab.style.color = current ? "#1d2924" : "#fff2b3";
  }
  if (modalFooter) {
    modalFooter.textContent = "Click a tab or use ← → to change pages · B, P or Esc to close";
  }
  if (state.page === "options") {
    modalContent.style.textAlign = "left";
    modalSaveButton.style.display = "none";
    modalSaveStatus.textContent = "";
    drawOptionsPage(modalContent);
    return;
  }
  if (state.page === "gear") {
    modalContent.style.textAlign = "left";
    modalSaveButton.style.display = "none";
    modalSaveStatus.textContent = "";
    drawGearPage(modalContent, state.gear);
    return;
  }
  if (state.page === "birds") {
    modalContent.style.textAlign = "left";
    modalSaveButton.style.display = "none";
    modalSaveStatus.textContent = "";
    drawBirdJournal(modalContent, state.birdJournal);
    return;
  }
  if (state.page === "notes") {
    modalContent.style.textAlign = "left";
    modalSaveButton.style.display = "none";
    modalSaveStatus.textContent = "";
    drawNotesPage(modalContent, state.birdJournal);
    return;
  }
  if (state.page === "help" || state.page === "quests") {
    modalContent.dataset.page = state.page;
    modalContent.textContent = state.page === "help" ? HOW_TO_USE : state.quests.join("\n\n");
    modalContent.style.textAlign = "left";
    modalSaveButton.style.display = "none";
    modalSaveStatus.textContent = "";
    return;
  }
  modalContent.style.textAlign = "center";
  if (state.page === "equipment") {
    drawItemsPage(modalContent, state);
    modalSaveButton.style.display = "none";
    modalSaveStatus.textContent = "";
  } else {
    modalContent.dataset.page = state.page;
    modalContent.textContent = [
      "Save your items, equipment, health, quests and chests in this browser.",
      "",
      "Press ENTER or click SAVE GAME to save now.",
      "Quick save any time with K.",
      "The game also saves itself every minute and when you close the tab.",
      "Your save loads automatically next time you open the game.",
      "When you come back, you start right where you were when the game last saved. A brand-new game starts in the Starter Village.",
    ].join("\n");
    modalSaveButton.style.display = "inline-block";
    if (!modalSaveStatus.textContent) modalSaveStatus.textContent = state.saveStatus;
  }
}

// Positions via plain left/top (computed from the element's own measured
// size), not a CSS `transform` — a transform here can land the element on a
// GPU-composited layer that some environments never flush into the final
// painted frame, even though the DOM reports it as fully visible.
function applyLine(entry: LineEntry, scale: number) {
  const { el, options } = entry;
  Object.assign(el.style, {
    position: "absolute",
    width: "auto",
    height: "auto",
    fontSize: `${options.fontSize * scale}px`,
    color: options.color,
    background: options.background,
    padding: options.padding ? `${options.padding * scale}px` : "0",
    borderRadius: options.padding ? `${4 * scale}px` : "0",
    textAlign: options.align,
    lineHeight: "1.35",
    textShadow:
      options.background === "transparent"
        ? "1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000"
        : "none",
    whiteSpace: options.maxWidth > 0 ? "normal" : "nowrap",
    maxWidth: options.maxWidth > 0 ? `${options.maxWidth * scale}px` : "none",
  });

  let left = options.x * scale - el.offsetWidth * options.originX;
  let top = options.y * scale - el.offsetHeight * options.originY;

  // Clamp fully inside the visible canvas rect. The host window can be
  // shorter/narrower than the game's own coordinate space assumes (or its
  // reported size can lag behind what's actually painted), so without this
  // a bottom- or edge-anchored line can end up partly or fully outside the
  // viewport even though its "logical" position is correct.
  if (root) {
    const maxLeft = root.clientWidth - el.offsetWidth;
    const maxTop = root.clientHeight - el.offsetHeight;
    left = Math.max(0, Math.min(left, Math.max(0, maxLeft)));
    top = Math.max(0, Math.min(top, Math.max(0, maxTop)));
  }

  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

function ensureLine(key: string, options: HudLineOptions): LineEntry {
  const merged: Required<HudLineOptions> = { ...DEFAULTS, ...options };
  let entry = lines.get(key);
  if (!entry) {
    const el = document.createElement("div");
    root!.appendChild(el);
    entry = { el, options: merged };
    lines.set(key, entry);
  } else {
    entry.options = merged;
  }
  return entry;
}

/** Sets (and creates, if needed) a HUD line's text and style. Pass "" to hide it. */
export function setHudLine(key: string, text: string, options: HudLineOptions) {
  if (!root) return;
  const entry = ensureLine(key, options);
  entry.el.textContent = text;
  entry.el.style.display = text ? "block" : "none";
  applyLine(entry, getScale());
}

export function setHudLineVisible(key: string, visible: boolean) {
  const entry = lines.get(key);
  if (entry) entry.el.style.display = visible ? "block" : "none";
}

/**
 * Hides every HUD line except persistent ones (hp/kills). Scenes rebuild
 * from scratch on restart/transition, but this module's state is global, so
 * each scene should call this on create() to avoid showing a stale line
 * (e.g. an NPC prompt) left behind by whichever scene ran before it.
 */
export function resetTransientHudLines() {
  for (const [key, entry] of lines) {
    if (key === "hp" || key === "kills" || key === "money" || key === "clock") continue;
    entry.el.style.display = "none";
    entry.el.textContent = "";
  }
}

export function updateHud(state: HudState) {
  // Re-synced every frame (not just on resize events) so the overlay can
  // never drift stale relative to the canvas, regardless of how reliably
  // the host fires resize notifications.
  syncLayout();
  setHearts(state.hp, state.maxHp);
  setHudLine("kills", `${state.level ? `⭐ Level ${state.level} · ` : ""}${state.swordLevel ? `🗡 Sword Lv ${state.swordLevel} · ` : ""}Kills: ${state.kills}`, { x: 6, y: 18, fontSize: 10 });
  setHudLine("money", `Coins: ${state.coins ?? 0}`, {
    x: 794,
    y: 6,
    originX: 1,
    fontSize: 10,
    color: "#ffe08a",
  });
  if (state.clock) {
    setHudLine("clock", state.clock, {
      x: 794,
      y: 18,
      originX: 1,
      fontSize: 10,
      color: state.night ? "#b9c8ff" : "#fff6c8",
    });
  }
}

// Pixel heart, 7x6. Each heart shows full, half or empty.
const HEART_ROWS = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
const heartRects = (color: string) =>
  HEART_ROWS.flatMap((row, y) =>
    [...row].map((cell, x) => (cell === "X" ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${color}"/>` : "")),
  ).join("");
const HEART_EMPTY = heartRects("#3b2430");
const HEART_FULL = heartRects("#e8434b");
const HEART_SHINE = `<rect x="1" y="1" width="1" height="1" fill="#ffb3b8"/>`;
let lastHearts = "";

/** Draws the health bar as hearts; hp counts hearts and moves in halves. */
function setHearts(hp: number, maxHp: number) {
  if (!root) return;
  const key = `${hp.toFixed(2)}/${maxHp}`;
  const entry = ensureLine("hp", { x: 6, y: 5, fontSize: 10 });
  if (key !== lastHearts) {
    lastHearts = key;
    const hearts: string[] = [];
    for (let i = 0; i < maxHp; i++) {
      const fill = Math.max(0, Math.min(1, hp - i));
      // Part of a heart shows just that much red (armor makes hits take away small pieces).
      const clipWidth = Math.round(fill * 7 * 4) / 4;
      hearts.push(
        `<svg viewBox="0 0 7 6" width="1.4em" height="1.2em" shape-rendering="crispEdges" style="margin-right:0.2em;filter:drop-shadow(1px 1px 0 #000)">` +
          `${HEART_EMPTY}<svg x="0" y="0" width="${clipWidth}" height="6">${HEART_FULL}${clipWidth ? HEART_SHINE : ""}</svg></svg>`,
      );
    }
    entry.el.innerHTML = hearts.join("");
    entry.el.setAttribute("aria-label", `Health ${Math.round(hp * 10) / 10} of ${maxHp} hearts`);
  }
  entry.el.style.display = "flex";
  applyLine(entry, getScale());
}
