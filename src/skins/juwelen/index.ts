import '@fontsource/cinzel/latin-800.css';
import '@fontsource/cinzel/latin-900.css';
import '@fontsource/josefin-sans/latin-600.css';
import './style.css';
import type { JuwelenBuild } from '../../core/index.ts';
import type { SlotLook } from '../../view/Show.ts';
import { loadArt, sounds } from './art.ts';
import type { JuwelenArt } from './art.ts';
import { JuwelenScene } from './JuwelenScene.ts';

/** The same pictures for every size of the table. */
let art: JuwelenArt | null = null;

export const look: SlotLook = {
  sounds,
  effects: { buy: 'chain', ready: 'star1', built: 'pay3' },
  async load() { art ??= await loadArt(); },
  scene(slot, mix, money) {
    if (!art) throw new Error('Pictures are not loaded');
    const { mark, chain } = slot.B as JuwelenBuild;
    return new JuwelenScene(art, mix, { money }, slot.grid, { mark, chain });
  },
};
