// Scene instances (MainScene, InteriorScene) are torn down and recreated on
// every transition, so anything that needs to survive a door trip — which
// chests were claimed, quest progress — lives here instead, at module scope.

import { ALL_BUILDINGS } from "./world/layout";

/** Every house has a treasure chest, and so does the tree house. */
export const BUILDING_COUNT = ALL_BUILDINGS.length + 1;

const claimedChests = new Set<number>();

export function isChestClaimed(buildingId: number): boolean {
  return claimedChests.has(buildingId);
}

export function claimChest(buildingId: number): void {
  claimedChests.add(buildingId);
}

export function treasureFound(): number {
  return claimedChests.size;
}

export const QUEST_KILL_TARGET = 5;

interface QuestState {
  given: boolean;
  completed: boolean;
}

export type SideQuestId = "islandFish" | "lighthouseWood" | "meadowWood";
export type IslandQuestId = SideQuestId;

export interface GameProgressSnapshot {
  claimedChests: number[];
  elderQuest: QuestState;
  sideQuests: Record<SideQuestId, QuestState>;
  islandQuests?: Record<SideQuestId, QuestState>;
  bonusMaxHp: number;
  clock?: { day: number; minutes: number };
}

const elderQuest: QuestState = { given: false, completed: false };
const sideQuests: Record<SideQuestId, QuestState> = {
  islandFish: { given: false, completed: false },
  lighthouseWood: { given: false, completed: false },
  meadowWood: { given: false, completed: false },
};

export function getElderQuest(): QuestState {
  return elderQuest;
}

export function markElderQuestGiven(): void {
  elderQuest.given = true;
}

export function markElderQuestCompleted(): void {
  elderQuest.completed = true;
}

export function getSideQuest(id: SideQuestId): QuestState {
  return sideQuests[id];
}

export function markSideQuestGiven(id: SideQuestId): void {
  sideQuests[id].given = true;
}

export function markSideQuestCompleted(id: SideQuestId): void {
  sideQuests[id].completed = true;
}

export const BASE_MAX_HP = 5;

let bonusMaxHp = 0;

export function getMaxHp(): number {
  return BASE_MAX_HP + bonusMaxHp;
}

export function addBonusMaxHp(amount: number): void {
  bonusMaxHp += amount;
}

// --- Day/night clock -------------------------------------------------------
// One in-game day lasts DAY_LENGTH_MS of real time. Night runs from 20:00 to
// 05:00, with dusk (18:00-20:00) and dawn (05:00-07:00) fading in between.

export const DAY_LENGTH_MS = 8 * 60 * 1000;
const MORNING = 7 * 60;
let clockDay = 1;
let clockMinutes = 8 * 60;

export function advanceClock(deltaMs: number): void {
  clockMinutes += (deltaMs / DAY_LENGTH_MS) * 1440;
  while (clockMinutes >= 1440) {
    clockMinutes -= 1440;
    clockDay += 1;
  }
}

export function getClock(): { day: number; minutes: number } {
  return { day: clockDay, minutes: clockMinutes };
}

/** 0 in full daylight, 1 in the middle of the night. */
export function getNightAmount(): number {
  const m = clockMinutes;
  if (m >= 20 * 60 || m < 5 * 60) return 1;
  if (m >= 18 * 60) return (m - 18 * 60) / 120;
  if (m < 7 * 60) return 1 - (m - 5 * 60) / 120;
  return 0;
}

/** Beds only work once it is getting dark (or before dawn). */
export function canSleepNow(): boolean {
  return clockMinutes >= 19 * 60 || clockMinutes < 5 * 60;
}

export function sleepUntilMorning(): void {
  if (clockMinutes >= MORNING) clockDay += 1;
  clockMinutes = MORNING;
}

export function formatClock(): string {
  const hours = Math.floor(clockMinutes / 60);
  const minutes = Math.floor(clockMinutes % 60 / 10) * 10;
  const label = getNightAmount() >= 0.5 ? "Night" : "Day";
  return `${label} ${clockDay} · ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function getGameProgressSnapshot(): GameProgressSnapshot {
  return {
    claimedChests: [...claimedChests],
    elderQuest: { ...elderQuest },
    sideQuests: {
      islandFish: { ...sideQuests.islandFish },
      lighthouseWood: { ...sideQuests.lighthouseWood },
      meadowWood: { ...sideQuests.meadowWood },
    },
    bonusMaxHp,
    clock: { day: clockDay, minutes: clockMinutes },
  };
}

export function restoreGameProgress(value: unknown): void {
  if (typeof value !== "object" || value === null) return;
  const saved = value as Partial<GameProgressSnapshot>;

  claimedChests.clear();
  if (Array.isArray(saved.claimedChests)) {
    for (const id of saved.claimedChests) {
      if (typeof id === "number" && Number.isInteger(id) && id >= 0) claimedChests.add(id);
    }
  }

  if (typeof saved.elderQuest?.given === "boolean") {
    elderQuest.given = saved.elderQuest.given;
  }
  if (typeof saved.elderQuest?.completed === "boolean") {
    elderQuest.completed = saved.elderQuest.completed;
  }
  const savedQuests = saved.sideQuests ?? saved.islandQuests;
  for (const id of ["islandFish", "lighthouseWood", "meadowWood"] as const) {
    const savedQuest = savedQuests?.[id];
    if (typeof savedQuest?.given === "boolean") sideQuests[id].given = savedQuest.given;
    if (typeof savedQuest?.completed === "boolean") sideQuests[id].completed = savedQuest.completed;
  }
  if (typeof saved.bonusMaxHp === "number" && Number.isFinite(saved.bonusMaxHp)) {
    bonusMaxHp = Math.max(0, Math.floor(saved.bonusMaxHp));
  }
  const clock = saved.clock;
  if (
    clock &&
    typeof clock.day === "number" && Number.isFinite(clock.day) &&
    typeof clock.minutes === "number" && Number.isFinite(clock.minutes)
  ) {
    clockDay = Math.max(1, Math.floor(clock.day));
    clockMinutes = Math.min(1439, Math.max(0, clock.minutes));
  }
}
