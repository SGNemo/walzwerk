import type { SlotDef } from '../types.ts';
import { GLUT } from './glut.ts';
import { JUWELEN } from './juwelen.ts';
import { WILDWUCHS } from './wildwuchs.ts';

export const SLOTS: readonly SlotDef[] = [GLUT, JUWELEN, WILDWUCHS] as unknown as readonly SlotDef[];

export function slotDef(index: number): SlotDef {
  const def = SLOTS[index];
  if (!def) throw new RangeError(`Unknown slot ${index}`);
  return def;
}
export * from './glut.ts';
export * from './juwelen.ts';
export * from './wildwuchs.ts';
