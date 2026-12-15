// Scene instances (MainScene, InteriorScene) are torn down and recreated on
// every transition, so anything that needs to survive a door trip — which
// chests were claimed, quest progress — lives here instead, at module scope.

export const BUILDING_COUNT = 16;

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
  victoryShown?: boolean;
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

// The main goal: restore Greenmeadow by recovering every lost treasure and
// helping every townsperson who asks (Elder Moss plus the side quests).
export const QUEST_TOTAL = 1 + 3;

export function questsCompleted(): number {
  return (
    (elderQuest.completed ? 1 : 0) +
    Object.values(sideQuests).filter((quest) => quest.completed).length
  );
}

export function isGameComplete(): boolean {
  return treasureFound() >= BUILDING_COUNT && questsCompleted() >= QUEST_TOTAL;
}

let victoryShown = false;
let introShown = false;

export function takeVictoryAnnouncement(): boolean {
  if (victoryShown || !isGameComplete()) return false;
  victoryShown = true;
  return true;
}

export function takeIntroAnnouncement(): boolean {
  if (introShown || isGameComplete()) return false;
  introShown = true;
  return true;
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
    victoryShown,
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
  victoryShown = saved.victoryShown === true;
}
