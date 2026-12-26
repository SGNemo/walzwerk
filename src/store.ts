import { parseSave } from './core/index.ts';
import type { Save } from './core/index.ts';

const SAVE = 'walzwerk.save', SETTINGS = 'walzwerk.settings';

export interface Settings { sound: boolean; auto: boolean; /** Volumes from 0 to 1. */ music: number; fx: number }

/** The browser may forbid storage. Then the game runs, but starts from zero next time. */
function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

/** `outdated`: something was stored, but this version cannot use it. */
export function loadGame(): { save: Save | null; outdated: boolean } {
  const text = read(SAVE), save = parseSave(text);
  return { save, outdated: !!text && !save };
}
export const saveGame = (s: Save): boolean => write(SAVE, s);

export function loadSettings(): Settings {
  let s: Partial<Settings> | null = null;
  try { s = JSON.parse(read(SETTINGS) ?? 'null') as Partial<Settings> | null; } catch { /* defaults */ }
  const volume = (x: unknown, or: number) => (typeof x === 'number' && x >= 0 && x <= 1 ? x : or);
  return { sound: s?.sound !== false, auto: s?.auto !== false, music: volume(s?.music, 0.7), fx: volume(s?.fx, 0.9) };
}
export const saveSettings = (s: Settings): boolean => write(SETTINGS, s);
