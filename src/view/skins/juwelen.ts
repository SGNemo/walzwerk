import pack from '../../skins/juwelen/img/pack.json';
import sheet from '../../skins/juwelen/img/symbols.webp?url';
import tile from '../../skins/juwelen/img/kachel.webp?url';
import type { JuwelenSlot } from '../../core/index.ts';
import { cut, joker, star, stone } from '../symbols.ts';
import type { Skin } from './skin.ts';

const symbols: Skin['symbols'] = { a: '#5f9dff', b: '#5fe08a', c: '#c18bff', d: '#ff4f6d', e: '#e8fbff', wi: '#ffffff', sc: '#ffd166', st: '#4d5876' };
const SHAPE = { a: 3, b: 0, c: 2, d: 4, e: 1 } as const;

export const juwelen: Skin = {
  colors: { tint: '77,226,255', hot: '206,92,255', line: '42,53,87', back: '#070a14', grid: '#0b1122', panel: '#0d1326' },
  symbols,
  sheet: { url: sheet, cell: pack.cell, ids: pack.ids },
  tile,
  draw(g, id, size) {
    if (id === 'wi') joker(g, size); else if (id === 'sc') star(g, symbols.sc, size); else if (id === 'st') stone(g, symbols.st, size);
    else cut(g, SHAPE[id], symbols[id], size);
  },
  // The whole group lights up as one patch.
  drawWins(g, wins, at, cell, alpha) {
    for (const w of wins) {
      const color = symbols[w.t], half = cell / 2, has = (c: number, r: number) => w.cells.some((x) => x.c === c && x.r === r);
      for (const x of w.cells) {
        const p = at(x);
        g.rect(p.x - half, p.y - half, cell, cell).fill({ color, alpha: alpha * 0.3 });
        for (const [dc, dr, x1, y1, x2, y2] of [[0, -1, -1, -1, 1, -1], [0, 1, -1, 1, 1, 1], [-1, 0, -1, -1, -1, 1], [1, 0, 1, -1, 1, 1]] as const) {
          if (!has(x.c + dc, x.r + dr)) g.moveTo(p.x + x1 * half, p.y + y1 * half).lineTo(p.x + x2 * half, p.y + y2 * half).stroke({ color, width: 4, alpha, cap: 'round' });
        }
      }
    }
  },
  marks: (slot) => (slot as unknown as JuwelenSlot).fields.flatMap((reel, c) => reel.flatMap((x, r) => (x ? [{ c, r, plate: '#ce5cff', text: `×${x}`, power: Math.min(1, x / 15) }] : []))),
  info: (slot) => `${slot.B.cols} × ${slot.rows} Steine`,
  showsMult: (slot) => !slot.hot && (slot as unknown as JuwelenSlot).B.chain > 0,
  shout: (wins) => { const n = Math.max(...wins.map((w) => w.n)); return n >= 12 ? `${n} auf einmal!` : null; },
};
