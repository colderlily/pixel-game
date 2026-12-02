export function getCoins(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}

export function changeCoins(value: unknown, amount: number): number {
  if (!Number.isFinite(amount)) return getCoins(value);
  return Math.max(0, getCoins(value) + Math.floor(amount));
}
