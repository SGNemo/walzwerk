import { parseSave } from './core/index.ts';
import type { Save } from './core/index.ts';

const SAVE = 'walzwerk.save', SETTINGS = 'walzwerk.settings';

export interface Settings { speed: 1 | 2 | 3; sound: boolean; auto: boolean }

/** The browser may forbid storage. Then the game runs, but starts from zero next time. */
function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export const loadGame = (): Save | null => parseSave(read(SAVE));
export const saveGame = (s: Save): boolean => write(SAVE, s);

export function loadSettings(): Settings {
  let s: Partial<Settings> | null = null;
  try { s = JSON.parse(read(SETTINGS) ?? 'null') as Partial<Settings> | null; } catch { /* defaults */ }
  return { speed: s?.speed === 2 || s?.speed === 3 ? s.speed : 1, sound: s?.sound !== false, auto: s?.auto !== false };
}
export const saveSettings = (s: Settings): boolean => write(SETTINGS, s);
