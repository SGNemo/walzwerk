import type { SlotDef } from '../../core/index.ts';
import { glut } from './glut.ts';
import { juwelen } from './juwelen.ts';
import type { Skin } from './skin.ts';
import { wildwuchs } from './wildwuchs.ts';

export type { Skin } from './skin.ts';
const SKINS: Record<string, Skin> = { glut, juwelen, wildwuchs };
export function skinOf(def: SlotDef): Skin {
  const skin = SKINS[def.id];
  if (!skin) throw new RangeError(`No skin for ${def.id}`);
  return skin;
}
