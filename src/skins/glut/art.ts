import { Assets, Rectangle, Texture } from 'pixi.js';
import type { SymbolId } from '../../core/index.ts';
import type { DigitSet } from '../kit/Digits.ts';
import type { SoundSet } from '../kit/Mixer.ts';
import pack from './img/pack.json';

/** Where the parts of the cabinet are. Unit: width of a cell. (x, y) is the upper left corner of the window. */
export interface Frame { w: number; h: number; x: number; y: number; cols: number; rows: number; cellH: number; /** Middle, width and height of the display. */ display: number[]; bulbs: number[][] }
const urls = import.meta.glob('./img/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (name: string) => { const u = urls[`./img/${name}.webp`]; if (!u) throw new Error(`Missing picture ${name}`); return u; };
export const imageUrl = url;
const load = (name: string) => Assets.load<Texture>({ src: url(name), parser: 'texture' });

export interface GlutArt {
  symbols: Record<SymbolId, Texture>;
  /** The same, smeared by speed. */
  fast: Record<SymbolId, Texture>;
  frame: Texture; frameInfo: Frame;
  words: Record<'gross' | 'mega' | 'giga' | 'frei', Texture>;
  coins: Texture[];
  digits: DigitSet;
  back: Texture; backFree: Texture;
  figure: Texture | null; cheer: Texture | null;
  /** How freely each point of the 17 × 25 net over the figure moves, 0 to 1. */
  hair: number[]; cheerHair: number[];
}
const part = (t: Texture, x: number, y: number, w: number, h: number) => new Texture({ source: t.source, frame: new Rectangle(x, y, w, h) });

export async function loadArt(cols: 3 | 4 | 5 = 5): Promise<GlutArt> {
  const [sheet, frame, gross, mega, giga, frei, coins, digits, back, backFree, figure, cheer] = await Promise.all([
    load('symbols'), load(`frame${cols}`), load('word_gross'), load('word_mega'), load('word_giga'), load('word_frei'), load('coins'), load('digits'),
    load('hintergrund'), load('hintergrund-frei'), pack.figure ? load('figur') : null, pack.cheer ? load('figur-jubel') : null,
  ]);
  const c = pack.cell, cut = (row: number) => Object.fromEntries((pack.ids as SymbolId[]).map((id, i) => [id, part(sheet, i * c, row * c, c, c)])) as Record<SymbolId, Texture>;
  const chars = Object.entries(pack.digits) as [string, number[]][];
  return {
    symbols: cut(0), fast: cut(1), frame, frameInfo: pack.frames[cols] as Frame, words: { gross, mega, giga, frei },
    coins: Array.from({ length: 8 }, (_, i) => part(coins, i * 96, 0, 96, 96)),
    digits: { tex: Object.fromEntries(chars.map(([ch, [x, w]]) => [ch, part(digits, x!, 0, w!, digits.height)])), width: Object.fromEntries(chars.map(([ch, [, w]]) => [ch, w! / digits.height])), tight: 0.06 },
    back, backFree, figure, cheer, hair: pack.hair, cheerHair: pack.cheerHair,
  };
}

const files = import.meta.glob('./audio/*.{mp3,wav}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const named = Object.fromEntries(Object.entries(files).map(([path, u]) => [path.replace(/^.*\/|\.\w+$/g, ''), u]));
export type GlutSound = 'spin' | 'roll' | 'stop' | 'star1' | 'star2' | 'star3' | 'tension' | 'win1' | 'win2' | 'win3' | 'tier1' | 'tier2' | 'tier3' | 'coin' | 'tick' | 'total' | 'free' | 'wipe' | 'stick' | 'tap';
/** Length and lead of the loops, written by art/music_glut.py. */
const loops = import.meta.glob('./audio/music.json', { eager: true, import: 'default' }) as Record<string, Record<string, { loop: number; lead: number }>>;
export const sounds: SoundSet<GlutSound> = {
  sounds: named as Record<GlutSound, string>,
  music: Object.fromEntries(Object.entries(Object.values(loops)[0] ?? {}).flatMap(([n, l]) => (named[n] ? [[n, { url: named[n], ...l }]] : []))),
};
