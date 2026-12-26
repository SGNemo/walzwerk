import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import './style.css';
import type { SlotLook } from '../../view/Show.ts';
import { loadArt, sounds } from './art.ts';
import type { WildArt } from './art.ts';
import { WildwuchsScene } from './WildwuchsScene.ts';

const arts = new Map<number, WildArt>();

export const look: SlotLook = {
  sounds,
  effects: { buy: 'gulp', ready: 'tap', built: 'win3' },
  async load({ B: { cols } }) {
    const [art] = await Promise.all([arts.get(cols) ?? loadArt(cols), ...[500, 600].map((w) => document.fonts.load(`${w} 20px 'Barlow Condensed'`).catch(() => []))]);
    arts.set(cols, art);
  },
  scene(slot, mix, money) {
    const art = arts.get(slot.B.cols);
    if (!art) throw new Error('Pictures are not loaded');
    return new WildwuchsScene(art, mix, { money }, slot.grid);
  },
};
