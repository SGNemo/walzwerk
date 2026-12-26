import pack from '../../skins/glut/img/pack.json';
import sheet from '../../skins/glut/img/symbols.webp?url';
import tile from '../../skins/glut/img/kachel.webp?url';
import type { GlutSlot } from '../../core/index.ts';
import { cut, joker, star, stone } from '../symbols.ts';
import type { Skin } from './skin.ts';

const symbols: Skin['symbols'] = { a: '#9aa6c4', b: '#ffb14d', c: '#ffe07a', d: '#ff6a3c', e: '#ff3d5e', wi: '#ffffff', sc: '#ffd166', st: '#5b5560' };
const SHAPE = { a: 3, b: 2, c: 0, d: 1, e: 4 } as const;
/** So that several lines can be told apart. */
const LINE = ['#ffd35c', '#ff7a4d', '#7de3ff', '#c79bff', '#7be38a', '#ff8ad0'];

export const glut: Skin = {
  colors: { tint: '255,140,60', hot: '255,214,74', line: '74,42,34', back: '#0f0705', grid: '#150d0e', panel: '#1b1110' },
  symbols,
  sheet: { url: sheet, cell: pack.cell, ids: pack.ids },
  tile,
  draw(g, id, size) {
    if (id === 'wi') joker(g, size); else if (id === 'sc') star(g, symbols.sc, size); else if (id === 'st') stone(g, symbols.st, size);
    else cut(g, SHAPE[id], symbols[id], size, id === 'e' ? '7' : '');
  },
  // Every line in its own colour, right across the reels.
  drawWins(g, wins, at, cell, alpha) {
    wins.forEach((w, i) => {
      const color = LINE[(w.line ?? i) % LINE.length]!, shift = ((i % 5) - 2) * Math.min(5, cell * 0.06);
      for (const [width, a] of [[12, 0.2], [4, 1]] as const) {
        w.cells.forEach((x, k) => { const p = at(x); if (k) g.lineTo(p.x, p.y + shift); else g.moveTo(p.x, p.y + shift); });
        g.stroke({ color, width, alpha: alpha * a, join: 'round', cap: 'round' });
      }
    });
  },
  marks: (slot) => (slot as unknown as GlutSlot).sticky.map((x) => ({ ...x, plate: '#ffd35c', power: 1 })),
  info: (slot) => `${(slot as unknown as GlutSlot).B.lines} Linien`,
  showsMult: () => false,
  shout: (wins, slot) => (wins.some((w) => w.n >= 5 && w.t === 'e') ? 'Fünf Siebenen!' : slot.hot ? null : wins.some((w) => w.n >= 5) ? 'Volle Linie!' : null),
};
