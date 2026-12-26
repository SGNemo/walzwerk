import type { SlotLook } from '../view/Show.ts';

/** Looks by id of the slot. Slots that are missing here are drawn by view/Stage.ts. */
export const LOOKS: Record<string, () => Promise<SlotLook>> = {
  wildwuchs: () => import('./wildwuchs/index.ts').then((m) => m.look),
  glut: () => import('./glut/index.ts').then((m) => m.look),
  juwelen: () => import('./juwelen/index.ts').then((m) => m.look),
};
