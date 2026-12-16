// Game-wide key/value store (inventory, coins, equipment flags...). It plays
// the role Phaser's registry used to, so saveGame.ts works unchanged.

export interface RegistryLike {
  get(key: string): any;
  set(key: string, value: unknown): void;
}

export class Registry implements RegistryLike {
  private data = new Map<string, unknown>();

  get(key: string): any {
    return this.data.get(key);
  }

  set(key: string, value: unknown): void {
    this.data.set(key, value);
  }
}
