// Daily challenges: three new goals every day, with prizes. Kept in this browser.

import { todayKey } from "./seasons";

export type DailyKind = "monsters" | "fish" | "trees" | "rocks" | "seaLoot" | "treasure" | "combo10" | "rolls" | "sailSeconds" | "swimSeconds" | "talk" | "carnival" | "hearts" | "horseRace" | "tents" | "boatRace" | "invasion" | "fishDerby" | "lava" | "concert" | "skyKills" | "slides" | "petBattle" | "train" | "pirates" | "balloon" | "mail" | "hide" | "soccer" | "maze" | "tag" | "snowball" | "haunted";

interface ChallengeDef {
  kind: DailyKind;
  /** How many, from easiest to hardest (one is picked each day). */
  goals: number[];
  text: (n: number) => string;
  emoji: string;
}

const POOL: ChallengeDef[] = [
  { kind: "monsters", goals: [5, 8, 12], text: (n) => `Beat ${n} monsters`, emoji: "⚔️" },
  { kind: "fish", goals: [3, 5, 8], text: (n) => `Catch ${n} fish`, emoji: "🐟" },
  { kind: "trees", goals: [3, 5, 8], text: (n) => `Chop ${n} trees`, emoji: "🪓" },
  { kind: "rocks", goals: [3, 5, 8], text: (n) => `Mine ${n} boulders`, emoji: "⛏" },
  { kind: "seaLoot", goals: [2, 4, 6], text: (n) => `Find ${n} treasures floating at sea`, emoji: "🛢" },
  { kind: "talk", goals: [3, 5, 8], text: (n) => `Talk to ${n} people (E)`, emoji: "💬" },
  { kind: "carnival", goals: [1, 2, 3], text: (n) => `Win tickets at ${n} carnival game${n > 1 ? "s" : ""} (🎡 Carnival Isle)`, emoji: "🎟️" },
  { kind: "hearts", goals: [1, 2, 3], text: (n) => `Fill ${n} friendship heart${n > 1 ? "s" : ""} 💖 (talk and answer questions)`, emoji: "💖" },
  { kind: "horseRace", goals: [1, 1, 2], text: (n) => `Finish the horse race${n > 1 ? ` ${n} times` : ""} (🐎 Derby Downs)`, emoji: "🐎" },
  { kind: "boatRace", goals: [1, 1, 2], text: (n) => `Finish the ⛵ boat race${n > 1 ? ` ${n} times` : ""} (south of the Starter Village)`, emoji: "⛵" },
  { kind: "invasion", goals: [1, 1, 1], text: () => "Save a village from a ⚔️ monster invasion", emoji: "⚔️" },
  { kind: "fishDerby", goals: [1, 1, 2], text: (n) => `Finish the 🎣 fishing tournament${n > 1 ? ` ${n} times` : ""}`, emoji: "🎣" },
  { kind: "lava", goals: [1, 1, 1], text: () => "Survive the 🌋 Volcano Escape", emoji: "🌋" },
  { kind: "concert", goals: [1, 1, 1], text: () => "Play a show at 🎤 Concert Night (7 PM)", emoji: "🎤" },
  { kind: "skyKills", goals: [3, 5, 8], text: (n) => `Beat ${n} sky raiders on your 🦅 griffin`, emoji: "🦅" },
  { kind: "slides", goals: [2, 3, 5], text: (n) => `Ride ${n} water slides on 🌊 Splash Isle`, emoji: "🛝" },
  { kind: "petBattle", goals: [1, 1, 1], text: () => "Win the 🐾 Pet Arena with your pet", emoji: "🐾" },
  { kind: "train", goals: [1, 2, 3], text: (n) => `Ride the 🚂 train ${n} time${n > 1 ? "s" : ""}`, emoji: "🚂" },
  { kind: "mail", goals: [1, 1, 2], text: (n) => `Deliver ${n} 📮 letter${n > 1 ? "s" : ""} from the post office`, emoji: "📮" },
  { kind: "hide", goals: [1, 1, 2], text: (n) => `Win 🙈 hide and seek${n > 1 ? ` ${n} times` : ""}`, emoji: "🙈" },
  { kind: "soccer", goals: [1, 1, 1], text: () => "Score a ⚽ goal on the soccer field", emoji: "⚽" },
  { kind: "maze", goals: [1, 1, 1], text: () => "Find the chest in the 🌿 hedge maze", emoji: "🌿" },
  { kind: "tag", goals: [3, 5, 8], text: (n) => `Tag ${n} kids in 🏃 tag on Playground Isle`, emoji: "🏃" },
  { kind: "balloon", goals: [1, 1, 1], text: () => "Take a 🎈 hot air balloon ride", emoji: "🎈" },
  { kind: "tents", goals: [1, 2, 3], text: (n) => `Play ${n} carnival tent game${n > 1 ? "s" : ""}`, emoji: "🎪" },
  { kind: "combo10", goals: [1, 1, 2], text: (n) => `Hit a 10-hit combo${n > 1 ? ` ${n} times` : ""}`, emoji: "🔥" },
  { kind: "rolls", goals: [10, 15, 25], text: (n) => `Dodge roll ${n} times (Q)`, emoji: "🌀" },
  { kind: "sailSeconds", goals: [60, 120, 180], text: (n) => `Sail your boat for ${n / 60} minute${n > 60 ? "s" : ""}`, emoji: "⛵" },
  { kind: "swimSeconds", goals: [20, 40, 60], text: (n) => `Swim for ${n} seconds`, emoji: "🏊" },
];

export interface DailyChallenge {
  kind: DailyKind;
  goal: number;
  have: number;
  done: boolean;
  text: string;
  emoji: string;
  reward: number;
}

interface DailyState {
  day: string;
  list: DailyChallenge[];
  bonusGiven: boolean;
}

const KEY = "greenmeadowDaily";

/** A number that's the same all day (so everyone's day has the same challenges) and different tomorrow. */
function daySeed(day: string): number {
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Math.abs(h);
}

function makeDay(day: string): DailyState {
  let seed = daySeed(day);
  const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0);
  const pool = [...POOL];
  const list: DailyChallenge[] = [];
  for (let i = 0; i < 3; i++) {
    const def = pool.splice(next() % pool.length, 1)[0];
    const goal = def.goals[i];
    list.push({ kind: def.kind, goal, have: 0, done: false, text: def.text(goal), emoji: def.emoji, reward: 60 + i * 30 });
  }
  return { day, list, bonusGiven: false };
}

let state: DailyState | undefined;

function load(): DailyState {
  const day = todayKey();
  if (state && state.day === day) return state;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as DailyState | null;
    if (saved && saved.day === day && Array.isArray(saved.list)) {
      // A challenge that can't be done any more (like the old buried treasure one) is swapped for a new one.
      saved.list.forEach((c, i) => {
        if (POOL.some((d) => d.kind === c.kind)) return;
        const def = POOL.find((d) => !saved.list.some((o) => o.kind === d.kind))!;
        const goal = def.goals[Math.min(i, 2)];
        saved.list[i] = { kind: def.kind, goal, have: 0, done: false, text: def.text(goal), emoji: def.emoji, reward: c.reward };
      });
      state = saved;
      save();
      return state;
    }
  } catch {
    // A broken save: start the day fresh.
  }
  state = makeDay(day);
  save();
  return state;
}

function save() {
  try {
    if (state) localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: progress still counts until the page closes.
  }
}

export function dailyChallenges(): DailyChallenge[] {
  return load().list;
}

/**
 * Count something toward today's challenges. Returns the challenges this finished (to celebrate),
 * and whether that finished all three (for the bonus prize).
 */
export function addDaily(kind: DailyKind, amount = 1): { finished: DailyChallenge[]; allDone: boolean } {
  const s = load();
  const finished: DailyChallenge[] = [];
  for (const c of s.list) {
    if (c.kind !== kind || c.done) continue;
    const before = Math.floor(c.have);
    c.have = Math.min(c.goal, c.have + amount);
    if (c.have >= c.goal) {
      c.done = true;
      finished.push(c);
    } else if (Math.floor(c.have) === before && kind.endsWith("Seconds")) {
      // Seconds tick up every frame: only save when a whole second has passed.
      continue;
    }
    save();
  }
  let allDone = false;
  if (finished.length && !s.bonusGiven && s.list.every((c) => c.done)) {
    s.bonusGiven = true;
    allDone = true;
    save();
  }
  return { finished, allDone };
}
