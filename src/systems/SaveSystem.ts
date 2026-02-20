import { GameState, createDefaultGameState } from '../types/GameState';

const SAVE_PREFIX = 'lemonade_empire_';
const CURRENT_VERSION = 6;
const MAX_SLOTS = 3;

export interface SaveSlotInfo {
  slot: number;
  exists: boolean;
  day?: number;
  cash?: number;
  reputation?: number;
  lastSaved?: number;
}

export class SaveSystem {
  static save(state: GameState, slot: number = 0): boolean {
    if (slot < 0 || slot >= MAX_SLOTS) return false;
    try {
      const data: GameState = {
        ...state,
        saveVersion: CURRENT_VERSION,
        lastSaved: Date.now(),
      };
      localStorage.setItem(SAVE_PREFIX + slot, JSON.stringify(data));
      return true;
    } catch {
      console.error('Failed to save game');
      return false;
    }
  }

  static load(slot: number = 0): GameState | null {
    if (slot < 0 || slot >= MAX_SLOTS) return null;
    try {
      const raw = localStorage.getItem(SAVE_PREFIX + slot);
      if (!raw) return null;
      const data = JSON.parse(raw) as GameState;
      return this.migrate(data);
    } catch {
      console.error('Failed to load game');
      return null;
    }
  }

  static delete(slot: number): void {
    localStorage.removeItem(SAVE_PREFIX + slot);
  }

  static getSlotInfo(): SaveSlotInfo[] {
    const slots: SaveSlotInfo[] = [];
    for (let i = 0; i < MAX_SLOTS; i++) {
      try {
        const raw = localStorage.getItem(SAVE_PREFIX + i);
        if (raw) {
          const data = JSON.parse(raw);
          slots.push({
            slot: i,
            exists: true,
            day: data.day,
            cash: data.cash,
            reputation: data.reputation,
            lastSaved: data.lastSaved,
          });
        } else {
          slots.push({ slot: i, exists: false });
        }
      } catch {
        slots.push({ slot: i, exists: false });
      }
    }
    return slots;
  }

  private static migrate(data: GameState): GameState {
    // Future version migrations go here
    if (!data.saveVersion || data.saveVersion < CURRENT_VERSION) {
      // merge with defaults for any missing fields
      const defaults = createDefaultGameState();
      return { ...defaults, ...data, saveVersion: CURRENT_VERSION };
    }
    return data;
  }
}
