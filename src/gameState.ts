// Scene instances (MainScene, InteriorScene) are torn down and recreated on
// every transition, so anything that needs to survive a door trip — which
// chests were claimed, quest progress — lives here instead, at module scope.

export const BUILDING_COUNT = 12;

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

const elderQuest: QuestState = { given: false, completed: false };

export function getElderQuest(): QuestState {
  return elderQuest;
}

export function markElderQuestGiven(): void {
  elderQuest.given = true;
}

export function markElderQuestCompleted(): void {
  elderQuest.completed = true;
}

export const BASE_MAX_HP = 5;

let bonusMaxHp = 0;

export function getMaxHp(): number {
  return BASE_MAX_HP + bonusMaxHp;
}

export function addBonusMaxHp(amount: number): void {
  bonusMaxHp += amount;
}
