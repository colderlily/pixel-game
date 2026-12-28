// Trophies: little goals that pay out coins when you reach them.
// Counters for things that leave no other trace (fish caught, trees chopped...) live here too.

export type StatId = "fish" | "trees" | "rocks" | "crops" | "rainWalks";
const stats: Record<StatId, number> = { fish: 0, trees: 0, rocks: 0, crops: 0, rainWalks: 0 };

export function addStat(id: StatId, amount = 1): void {
  stats[id] += amount;
}

export function getStat(id: StatId): number {
  return stats[id];
}

/** What the game knows right now, for checking trophies. */
export interface TrophyFacts {
  kills: number;
  treasure: number;
  treasureTotal: number;
  quests: number;
  birds: number;
  coins: number;
  level: number;
  bossesBeaten: number;
  guardians: number;
  shadowKing: boolean;
}

interface Trophy {
  id: string;
  emoji: string;
  name: string;
  what: string;
  reward: number;
  done: (f: TrophyFacts) => boolean;
  /** For the trophy page: how far along you are. */
  progress: (f: TrophyFacts) => [number, number];
}

function count(name: string, emoji: string, what: string, reward: number, need: number, get: (f: TrophyFacts) => number, id: string): Trophy {
  return { id, emoji, name, what, reward, done: (f) => get(f) >= need, progress: (f) => [Math.min(get(f), need), need] };
}

export const TROPHIES: Trophy[] = [
  count("First Bite", "🎣", "Catch your first fish", 10, 1, () => stats.fish, "fish1"),
  count("Fisher", "🐟", "Catch 25 fish", 40, 25, () => stats.fish, "fish25"),
  count("Master Angler", "🐋", "Catch 100 fish", 150, 100, () => stats.fish, "fish100"),
  count("Timber!", "🪓", "Chop 20 trees", 30, 20, () => stats.trees, "trees20"),
  count("Lumberjack", "🌲", "Chop 150 trees", 120, 150, () => stats.trees, "trees150"),
  count("Rock On", "⛏", "Mine 20 rocks", 30, 20, () => stats.rocks, "rocks20"),
  count("Deep Digger", "💎", "Mine 150 rocks", 120, 150, () => stats.rocks, "rocks150"),
  count("Green Thumb", "🌱", "Harvest your first crop", 15, 1, () => stats.crops, "crops1"),
  count("Farmer", "🥕", "Harvest 30 crops", 60, 30, () => stats.crops, "crops30"),
  count("Harvest King", "🌾", "Harvest 150 crops", 200, 150, () => stats.crops, "crops150"),
  count("First Fight", "⚔", "Defeat a monster", 10, 1, (f) => f.kills, "kill1"),
  count("Monster Hunter", "🗡", "Defeat 50 monsters", 60, 50, (f) => f.kills, "kill50"),
  count("Hero of Greenmeadow", "🛡", "Defeat 300 monsters", 250, 300, (f) => f.kills, "kill300"),
  count("Boss Slayer", "👑", "Beat a boss", 80, 1, (f) => f.bossesBeaten, "boss1"),
  count("Guardian Breaker", "🗝", "Beat all 4 Guardian bosses", 300, 4, (f) => f.guardians, "guardians4"),
  { id: "shadowKing", emoji: "🌟", name: "Savior of the Islands", what: "Defeat the Shadow King", reward: 1000, done: (f) => f.shadowKing, progress: (f) => [f.shadowKing ? 1 : 0, 1] },
  count("Treasure Seeker", "💰", "Open 10 treasure chests", 40, 10, (f) => f.treasure, "chest10"),
  { id: "chestAll", emoji: "🏆", name: "Every Last Chest", what: "Open every treasure chest", reward: 400, done: (f) => f.treasure >= f.treasureTotal, progress: (f) => [f.treasure, f.treasureTotal] },
  count("Helper", "🤝", "Finish 5 quests", 30, 5, (f) => f.quests, "quest5"),
  count("Island Friend", "🏝", "Finish 25 quests", 120, 25, (f) => f.quests, "quest25"),
  count("Bird Watcher", "🐦", "Find 5 birds", 25, 5, (f) => f.birds, "bird5"),
  count("Bird Expert", "🦜", "Find 20 birds", 100, 20, (f) => f.birds, "bird20"),
  count("Piggy Bank", "🪙", "Have 500 coins at once", 50, 500, (f) => f.coins, "coins500"),
  count("Rich!", "💸", "Have 3000 coins at once", 200, 3000, (f) => f.coins, "coins3000"),
  count("Level 10", "⭐", "Reach level 10", 80, 10, (f) => f.level, "level10"),
  count("Singing in the Rain", "☔", "Walk around in the rain for 60 seconds", 25, 60, () => Math.floor(stats.rainWalks), "rain"),
];

const earned = new Set<string>();

/** Trophies you just earned this check (each only once, ever). */
export function checkTrophies(f: TrophyFacts): Trophy[] {
  const fresh: Trophy[] = [];
  for (const t of TROPHIES) {
    if (!earned.has(t.id) && t.done(f)) {
      earned.add(t.id);
      fresh.push(t);
    }
  }
  return fresh;
}

/** The trophy page, one line per trophy. */
export function trophyLines(f: TrophyFacts): string[] {
  const got = TROPHIES.filter((t) => earned.has(t.id)).length;
  const lines = [`🏆 ${got} of ${TROPHIES.length} trophies   (each one pays coins!)`];
  for (const t of TROPHIES) {
    if (earned.has(t.id)) lines.push(`${t.emoji} ✓ ${t.name}: ${t.what}  (+${t.reward} coins)`);
    else {
      const [have, need] = t.progress(f);
      lines.push(`🔒 ${t.name}: ${t.what}  [${have}/${need}]  → ${t.reward} coins`);
    }
  }
  return lines;
}

export interface TrophySnapshot {
  stats: Partial<Record<StatId, number>>;
  earned: string[];
}

export function getTrophySnapshot(): TrophySnapshot {
  return { stats: { ...stats }, earned: [...earned] };
}

export function restoreTrophies(value: unknown): void {
  for (const k of Object.keys(stats) as StatId[]) stats[k] = 0;
  earned.clear();
  if (typeof value !== "object" || value === null) return;
  const v = value as Partial<TrophySnapshot>;
  if (v.stats && typeof v.stats === "object") {
    for (const k of Object.keys(stats) as StatId[]) {
      const n = v.stats[k];
      if (typeof n === "number" && Number.isFinite(n) && n >= 0) stats[k] = n;
    }
  }
  if (Array.isArray(v.earned)) for (const id of v.earned) if (typeof id === "string") earned.add(id);
}
