// The maps of Slime Siege. The field is 16 tiles wide and 10 tall. The slimes walk the path
// through these corners (column, row) in order; the castle sits at the last one.

export const COLS = 16;
export const ROWS = 10;

export interface MapTheme {
  sky: number;
  grass: number;
  grass2: number;
  path: number;
  edge: number;
  deco: "tree" | "cactus" | "pine" | "mushroom" | "palm" | "candy" | "crystal" | "grave" | "rock" | "cloud";
  decoColor: number;
  snow?: boolean;
}

export interface SlimeMap {
  name: string;
  emoji: string;
  corners: [number, number][];
  /** More ways in: each one starts at its own cave and joins the main path where it ends. */
  extra: [number, number][][];
  waves: number;
  theme: MapTheme;
}

export const MAPS: SlimeMap[] = [
  {
    name: "Green Meadow", emoji: "🌼", waves: 8,
    corners: [[-1, 2], [5, 2], [5, 7], [11, 7], [11, 3], [16, 3]],
    extra: [[[8, 10], [8, 7]]],
    theme: { sky: 0x8ad0ff, grass: 0x6ac85a, grass2: 0x5ab84a, path: 0xd8b87a, edge: 0x7a5a3a, deco: "tree", decoColor: 0x3a9a3a },
  },
  {
    name: "Sandy Dunes", emoji: "🏜️", waves: 9,
    corners: [[-1, 8], [3, 8], [3, 1], [8, 1], [8, 8], [13, 8], [13, 4], [16, 4]],
    extra: [[[8, -1], [8, 1]]],
    theme: { sky: 0xffd8a0, grass: 0xf0d090, grass2: 0xe8c47a, path: 0xc89a5a, edge: 0x8a6a3a, deco: "cactus", decoColor: 0x4a9a4a },
  },
  {
    name: "Snowy Pass", emoji: "❄️", waves: 10,
    corners: [[-1, 1], [13, 1], [13, 4], [2, 4], [2, 7], [16, 7]],
    extra: [[[16, 4], [13, 4]]],
    theme: { sky: 0xc8e0f8, grass: 0xf4f8ff, grass2: 0xe4ecf8, path: 0x9aa8c0, edge: 0x6a7890, deco: "pine", decoColor: 0x2a6a4a, snow: true },
  },
  {
    name: "Mushroom Swamp", emoji: "🍄", waves: 10,
    corners: [[6, -1], [6, 3], [2, 3], [2, 8], [9, 8], [9, 5], [13, 5], [13, 10]],
    extra: [[[16, 2], [9, 2], [9, 5]]],
    theme: { sky: 0x9ab89a, grass: 0x5a8a4a, grass2: 0x4a7a3a, path: 0x7a6a4a, edge: 0x4a3a2a, deco: "mushroom", decoColor: 0xe84a4a },
  },
  {
    name: "Pirate Beach", emoji: "🏴‍☠️", waves: 11,
    corners: [[-1, 5], [3, 5], [3, 1], [7, 1], [7, 8], [11, 8], [11, 1], [14, 1], [14, 10]],
    extra: [[[-1, 9], [7, 9], [7, 8]]],
    theme: { sky: 0x6ac8ff, grass: 0xf8e0a0, grass2: 0xf0d48a, path: 0xc8a86a, edge: 0x3a8ad8, deco: "palm", decoColor: 0x3ab84a },
  },
  {
    name: "Candy Land", emoji: "🍭", waves: 11,
    corners: [[-1, 1], [4, 1], [4, 8], [8, 8], [8, 2], [12, 2], [12, 8], [16, 8]],
    extra: [[[10, -1], [10, 2]]],
    theme: { sky: 0xffd0f0, grass: 0xffb0e0, grass2: 0xff9ad4, path: 0xfff0c8, edge: 0xd85a9a, deco: "candy", decoColor: 0xff3a6a },
  },
  {
    name: "Crystal Cave", emoji: "💎", waves: 12,
    corners: [[-1, 8], [2, 8], [2, 2], [5, 2], [5, 8], [8, 8], [8, 2], [11, 2], [11, 8], [14, 8], [14, 2], [16, 2]],
    extra: [[[5, -1], [5, 2]]],
    theme: { sky: 0x1a1a3a, grass: 0x3a3a5a, grass2: 0x34344e, path: 0x6a6a8a, edge: 0x2a2a3a, deco: "crystal", decoColor: 0x6ae8ff },
  },
  {
    name: "Spooky Night", emoji: "👻", waves: 12,
    corners: [[-1, 4], [5, 4], [5, 1], [10, 1], [10, 8], [14, 8], [14, 4], [16, 4]],
    extra: [[[-1, 8], [10, 8]]],
    theme: { sky: 0x14102a, grass: 0x3a4a3a, grass2: 0x324032, path: 0x5a5060, edge: 0x2a2030, deco: "grave", decoColor: 0x9a9aa8 },
  },
  {
    name: "Lava Fields", emoji: "🌋", waves: 13,
    corners: [[-1, 1], [14, 1], [14, 8], [1, 8], [1, 4], [10, 4]],
    extra: [[[16, 6], [14, 6]]],
    theme: { sky: 0x4a1a14, grass: 0x4a3030, grass2: 0x402828, path: 0x2a2020, edge: 0xff6a1a, deco: "rock", decoColor: 0x5a3a3a },
  },
  {
    name: "Sky Castle", emoji: "👑", waves: 15,
    corners: [[16, 5], [12, 5], [12, 1], [3, 1], [3, 8], [9, 8], [9, 5], [7, 5]],
    extra: [[[6, 10], [6, 8]], [[-1, 3], [3, 3]]],
    theme: { sky: 0x8ab8ff, grass: 0xe8f0ff, grass2: 0xd8e4ff, path: 0xb8a8e8, edge: 0x8a7ad8, deco: "cloud", decoColor: 0xffffff },
  },
];
