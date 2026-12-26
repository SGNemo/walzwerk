import '@fontsource/alfa-slab-one/latin-400.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import './style.css';
import type { SlotLike } from '../../core/index.ts';
import type { SlotLook } from '../../view/Show.ts';
import { loadArt, sounds } from './art.ts';
import type { GlutArt } from './art.ts';
import { GlutScene } from './GlutScene.ts';

const arts = new Map<number, GlutArt>();
const cols = (slot: SlotLike) => slot.B.cols as 3 | 4 | 5;

export const look: SlotLook = {
  sounds,
  effects: { buy: 'stick', ready: 'star1', built: 'win3' },
  async load(slot) {
    const n = cols(slot);
    const [art] = await Promise.all([arts.get(n) ?? loadArt(n), ...["400 40px 'Alfa Slab One'", "500 20px 'Barlow Condensed'", "600 20px 'Barlow Condensed'"].map((f) => document.fonts.load(f).catch(() => []))]);
    arts.set(n, art);
  },
  scene(slot, mix, money) {
    const art = arts.get(cols(slot));
    if (!art) throw new Error('Pictures are not loaded');
    return new GlutScene(art, mix, { money }, slot.grid);
  },
};
