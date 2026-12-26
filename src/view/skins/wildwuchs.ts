import tile from '../../skins/wildwuchs/img/kachel.webp?url';
import pack from '../../skins/wildwuchs/img/pack.json';
import sheet from '../../skins/wildwuchs/img/symbols.webp?url';
import type { WildwuchsSlot } from '../../core/index.ts';
import { joker, plant, star, stone } from '../symbols.ts';
import type { Skin } from './skin.ts';

const symbols: Skin['symbols'] = { a: '#4fe08a', b: '#4db8ff', c: '#a77bff', d: '#ff6bb0', e: '#ffc53d', wi: '#ffffff', sc: '#ffd166', st: '#53655a' };
const SHAPE = { a: 'leaf', b: 'drop', c: 'berry', d: 'blossom', e: 'crown' } as const;

export const wildwuchs: Skin = {
  colors: { tint: '104,240,130', hot: '255,104,170', line: '34,78,54', back: '#04100a', grid: '#08160f', panel: '#0a1a11' },
  symbols,
  sheet: { url: sheet, cell: pack.cell, ids: pack.ids },
  tile,
  draw(g, id, size) {
    if (id === 'wi') joker(g, size); else if (id === 'sc') star(g, symbols.sc, size); else if (id === 'st') stone(g, symbols.st, size);
    else plant(g, SHAPE[id], symbols[id], size);
  },
  // Light runs along every way from reel to reel.
  drawWins(g, wins, at, _cell, alpha) {
    for (const w of wins) for (const a of w.cells) for (const b of w.cells) {
      if (b.c !== a.c + 1) continue;
      const p = at(a), q = at(b);
      for (const [width, k] of [[10, 0.22], [3, 1]] as const) g.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke({ color: symbols[w.t], width, alpha: alpha * k * 0.75 });
    }
  },
  info: (slot) => `${slot.hot || slot.running ? `${slot.rows} Reihen\n` : ''}${(slot.rows ** slot.B.cols).toLocaleString('de-DE')} Wege`,
  showsMult: (slot) => !slot.hot && (slot as unknown as WildwuchsSlot).B.growth > 0,
  grows: true,
  shout: (wins, slot) => (!slot.hot && wins.some((w) => w.n >= 5) ? 'Fünf Walzen!' : null),
};
