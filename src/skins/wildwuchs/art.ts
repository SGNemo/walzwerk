import '@fontsource/luckiest-guy/latin-400.css';
import { Assets, Rectangle, Texture } from 'pixi.js';
import type { SymbolId } from '../../core/index.ts';
import type { SoundSet } from '../kit/Mixer.ts';
import * as p from './paint.ts';
import type { PlantKind } from './paint.ts';
import places from './img/figur.json';
import pack from './img/pack.json';

export const FONT = "'Luckiest Guy', 'Arial Black', sans-serif";
/** Main colour of a symbol for splashes and trails. */
export const JUICE: Record<SymbolId, number> = { a: 0x8df22c, b: 0x27d3ff, c: 0xa045ff, d: 0xff4fa6, e: 0xffd21f, wi: 0xffc21a, sc: 0xfff04a, st: 0x8794a6 };

const PARTS = ['figur', 'arm-l', 'arm-r', 'mund-zu', 'mund-auf', 'mund-schrei'] as const;
type Part = (typeof PARTS)[number];

export interface WildArt {
  symbols: Record<SymbolId, Texture>;
  back: Texture; backFree: Texture;
  trunk: Texture; log: Texture; sign: Texture;
  /** By colour: 0 to 2 for the day, 3 to 5 for the night. */
  plants: Record<PlantKind, Texture[]>;
  /** The painted chameleon in parts, cut by art/cut_wildwuchs.py and art/cut_wildwuchs_mund.py, and where they were: left, top, right, bottom. */
  figure: Record<Part, Texture>; places: Record<string, number[]>;
  puff: Texture; splat: Texture; confetti: Texture; coins: Texture[]; speed: Texture;
  bursts: Texture[];
}
const urls = import.meta.glob('./img/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const load = (name: string) => Assets.load<Texture>({ src: urls[`./img/${name}.webp`]!, parser: 'texture' });
type Shared = Omit<WildArt, 'log' | 'sign'>;
let shared: Promise<Shared> | null = null;
/** Loads what is painted and draws the rest. Only log and sign depend on the number of reels. */
export async function loadArt(cols: number): Promise<WildArt> {
  shared ??= loadShared().catch((e: unknown) => { shared = null; throw e; });
  return { ...(await shared), log: p.paintLog(cols), sign: p.paintSign(cols) };
}
async function loadShared(): Promise<Shared> {
  await document.fonts.load(`400 40px ${FONT}`).catch(() => []);
  const [sheet, back, backFree, ...parts] = await Promise.all(['symbols', 'hintergrund', 'hintergrund-frei', ...PARTS].map(load)) as [Texture, Texture, Texture, ...Texture[]];
  const c = pack.cell, kinds: PlantKind[] = ['leaf', 'fern', 'monstera', 'flower', 'curl', 'bud'];
  return {
    symbols: Object.fromEntries(pack.ids.map((id, i) => [id, new Texture({ source: sheet.source, frame: new Rectangle(i * c, 0, c, c) })])) as WildArt['symbols'],
    back, backFree,
    trunk: p.paintTrunk(),
    plants: Object.fromEntries(kinds.map((k) => [k, [0, 1, 2, 3, 4, 5].map((i) => p.paintPlant(k, i > 2, i))])) as WildArt['plants'],
    figure: Object.fromEntries(PARTS.map((n, i) => [n, parts[i]!])) as WildArt['figure'], places,
    puff: p.paintPuff(), splat: p.paintSplat(), confetti: p.paintConfetti(), coins: [1, 0.75, 0.4, 0.12, 0.4, 0.75].map(p.paintCoin), speed: p.paintSpeed(),
    bursts: [p.paintBurst('#fff04a', '#ff9a1a', 15), p.paintBurst('#ff8a2a', '#e0203a', 17), p.paintBurst('#ff5fc8', '#8a1fe0', 21)],
  };
}

const files = import.meta.glob('./audio/*.{mp3,wav}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const named = Object.fromEntries(Object.entries(files).map(([path, u]) => [path.replace(/^.*\/|\.\w+$/g, ''), u]));
export type WildSound = 'spin' | 'land' | 'star1' | 'star2' | 'star3' | 'tension' | 'hit' | 'pop' | 'lick' | 'gulp' | 'grow' | 'top' | 'yell' | 'win1' | 'win2' | 'win3' | 'tier1' | 'tier2' | 'tier3' | 'coin' | 'tick' | 'total' | 'free' | 'wipe' | 'tap';
/** Length and lead of the loops, written together with the music. */
const loops = import.meta.glob('./audio/music.json', { eager: true, import: 'default' }) as Record<string, Record<string, { loop: number; lead: number }>>;
export const sounds: SoundSet<WildSound> = {
  sounds: named as Record<WildSound, string>,
  music: Object.fromEntries(Object.entries(Object.values(loops)[0] ?? {}).flatMap(([n, l]) => (named[n] ? [[n, { url: named[n], ...l }]] : []))),
};
