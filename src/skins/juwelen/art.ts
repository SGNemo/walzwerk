import { Assets, Rectangle, Texture } from 'pixi.js';
import type { SymbolId } from '../../core/index.ts';
import type { DigitSet } from '../kit/Digits.ts';
import type { Pose } from '../kit/Figure.ts';
import type { SoundSet } from '../kit/Mixer.ts';
import rawPack from './img/pack.json';

interface PosePack { hair: number[]; gem: [number, number] | null; /** The stone over her hand is not in the picture, the scene lets it float there. */ float?: boolean }
const pack = rawPack as unknown as { cell: number; ids: SymbolId[]; figure: PosePack | null; cheer: PosePack | null; /** The wheel of the vault door is a picture of its own: width and offset from the middle, as shares of the door. */ wheel: [number, number, number] };
const urls = import.meta.glob('./img/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const load = (name: string) => {
  const src = urls[`./img/${name}.webp`];
  if (!src) throw new Error(`Missing picture ${name}`);
  return Assets.load<Texture>({ src, parser: 'texture' });
};
export const FONT = "'Cinzel', 'Times New Roman', serif";

/** Steps of a big win, as multiples of the stake. */
export const TIERS = [
  { from: 10, word: ['Fette', 'Beute'], time: 2.4 },
  { from: 25, word: ['Meister', 'Stück'], time: 3.2 },
  { from: 60, word: ['Jahrhundert', 'Coup'], time: 4.2 },
] as const;

function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  draw(c.getContext('2d')!);
  return c;
}
type Metal = 'platinum' | 'gold';
const METAL: Record<Metal, readonly (readonly [number, string])[]> = {
  platinum: [[0, '#ffffff'], [0.3, '#cfe0ff'], [0.49, '#8fa9e0'], [0.51, '#f4f8ff'], [0.72, '#b9cdf6'], [1, '#7f97d2']],
  gold: [[0, '#fffbe6'], [0.3, '#ffe39a'], [0.49, '#e0a23c'], [0.51, '#fff3c4'], [0.72, '#ffd06a'], [1, '#c57d28']],
};
/** Letters like cut metal with a hard edge of light through the middle. */
function engrave(g: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, metal: Metal): void {
  g.font = `900 ${px}px ${FONT}`; g.lineJoin = 'round'; g.textBaseline = 'alphabetic';
  const top = y - px * 0.72, f = g.createLinearGradient(0, top, 0, y);
  for (const [p, c] of METAL[metal]) f.addColorStop(p, c);
  g.save(); g.shadowColor = metal === 'gold' ? 'rgba(255,150,60,.8)' : 'rgba(90,140,255,.9)'; g.shadowBlur = px * 0.22;
  g.strokeStyle = '#0a0f2c'; g.lineWidth = px * 0.17; g.strokeText(text, x, y + px * 0.04); g.restore();
  g.fillStyle = metal === 'gold' ? '#6e3d12' : '#33457f';
  for (let i = Math.ceil(px * 0.05); i > 0; i--) g.fillText(text, x, y + i);
  g.fillStyle = f; g.fillText(text, x, y);
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(1, px * 0.012); g.strokeText(text, x, y);
}
const measure = document.createElement('canvas').getContext('2d')!;
const width = (text: string, px: number) => { measure.font = `900 ${px}px ${FONT}`; return measure.measureText(text).width; };

/** One or two lines as a picture, the longest one fills the width. */
export function wordCanvas(lines: readonly string[], metal: Metal = 'platinum', room = 1000): HTMLCanvasElement {
  const pad = 60, sizes = lines.map((l) => Math.min(230, (230 * (room - 2 * pad)) / width(l, 230))), h = sizes.reduce((s, p) => s + p * 0.94, 0);
  return paint(room, h + pad, (g) => {
    g.textAlign = 'center';
    let y = pad * 0.35;
    lines.forEach((l, i) => { y += sizes[i]! * 0.94; engrave(g, l, room / 2, y - sizes[i]! * 0.06, sizes[i]!, metal); });
  });
}
function digitSet(metal: Metal): DigitSet {
  const chars = [...'0123456789.,€×+'], px = 110, pad = 20, h = 128, w = chars.map((ch) => Math.ceil(width(ch, px)) + pad * 2), x = w.map((_, i) => w.slice(0, i).reduce((a, b) => a + b, 0));
  const strip = Texture.from(paint(x.at(-1)! + w.at(-1)!, h, (g) => chars.forEach((ch, i) => engrave(g, ch, x[i]! + pad, 102, px, metal))));
  return { tex: Object.fromEntries(chars.map((ch, i) => [ch, part(strip, x[i]!, 0, w[i]!, h)])), width: Object.fromEntries(chars.map((ch, i) => [ch, w[i]! / h])), tight: (pad * 2 - 3) / h };
}
const part = (t: Texture, x: number, y: number, w: number, h: number) => new Texture({ source: t.source, frame: new Rectangle(x, y, w, h) });

export interface JuwelenArt {
  symbols: Record<SymbolId, Texture>;
  words: Texture[];
  digits: Record<Metal, DigitSet>;
  back: Texture; backFree: Texture; door: Texture; wheel: Texture; wheelAt: [number, number, number];
  figure: Pose | null; cheer: Pose | null; float: boolean;
  /** White, for adding light: a cone that opens downwards, a four-pointed glint, a splinter of glass, a pillar. */
  cone: Texture; glint: Texture; splinter: Texture; pillar: Texture;
}
export async function loadArt(): Promise<JuwelenArt> {
  const [sheet, back, backFree, door, wheel, figure, cheer] = await Promise.all([
    load('symbols'), load('hintergrund'), load('hintergrund-frei'), load('tresor'), load('rad'), pack.figure ? load('figur') : null, pack.cheer ? load('figur-jubel') : null,
    ...["900 60px 'Cinzel'", "600 20px 'Josefin Sans'"].map((f) => document.fonts.load(f, 'Aä0€').catch(() => [])),
  ]) as [Texture, Texture, Texture, Texture, Texture | null, Texture | null, Texture | null];
  const pose = (tex: Texture | null, p: PosePack | null): Pose | null => tex && p && { tex, hair: p.hair, gem: p.gem };
  return {
    symbols: Object.fromEntries(pack.ids.map((id, i) => [id, part(sheet, i * pack.cell, 0, pack.cell, pack.cell)])) as Record<SymbolId, Texture>,
    words: TIERS.map((t, i) => Texture.from(wordCanvas(t.word, i === 2 ? 'gold' : 'platinum'))),
    digits: { platinum: digitSet('platinum'), gold: digitSet('gold') },
    back, backFree, door, wheel: wheel!, wheelAt: pack.wheel, figure: pose(figure, pack.figure), cheer: pose(cheer, pack.cheer), float: !!pack.figure?.float,
    cone: Texture.from(paint(256, 512, (g) => {
      const f = g.createLinearGradient(0, 0, 0, 512); f.addColorStop(0, 'rgba(255,255,255,.95)'); f.addColorStop(0.5, 'rgba(255,255,255,.4)'); f.addColorStop(1, 'rgba(255,255,255,0)');
      g.filter = 'blur(9px)'; g.fillStyle = f; g.beginPath(); g.moveTo(118, 6); g.lineTo(138, 6); g.lineTo(232, 512); g.lineTo(24, 512); g.fill();
    })),
    glint: Texture.from(paint(128, 128, (g) => {
      g.translate(64, 64);
      const f = g.createRadialGradient(0, 0, 0, 0, 0, 22); f.addColorStop(0, '#fff'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(-64, -64, 128, 128);
      g.fillStyle = 'rgba(255,255,255,.95)';
      for (const [r, w] of [[62, 3.2], [62, 3.2]] as const) { g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, w, r, 0); g.quadraticCurveTo(0, -w, -r, 0); g.fill(); g.rotate(Math.PI / 2); }
    })),
    splinter: Texture.from(paint(48, 48, (g) => {
      const f = g.createLinearGradient(6, 4, 40, 44); f.addColorStop(0, '#fff'); f.addColorStop(0.5, 'rgba(255,255,255,.35)'); f.addColorStop(1, 'rgba(255,255,255,.85)');
      g.fillStyle = f; g.beginPath(); g.moveTo(8, 4); g.lineTo(42, 20); g.lineTo(18, 45); g.fill();
    })),
    pillar: Texture.from(paint(64, 256, (g) => {
      for (let x = 0; x < 64; x++) { const k = Math.exp(-(((x - 31.5) / 13) ** 2)), f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(1, `rgba(255,255,255,${k})`); g.fillStyle = f; g.fillRect(x, 0, 1, 256); }
    })),
  };
}

const files = import.meta.glob('./audio/*.{mp3,wav}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const named = Object.fromEntries(Object.entries(files).map(([path, u]) => [path.replace(/^.*\/|\.\w+$/g, ''), u]));
export type JuwelenSound = 'spin' | 'land' | 'star1' | 'star2' | 'star3' | 'tension' | 'alarm' | 'charge' | 'shatter1' | 'shatter2' | 'shatter3' | 'pay1' | 'pay2' | 'pay3' | 'field' | 'fly' | 'slam' | 'chain' | 'tier1' | 'tier2' | 'tier3' | 'tick' | 'gem' | 'total' | 'free' | 'door' | 'open' | 'tap';
/** Length and lead of the loops, written by art/music_glut.py. */
const loops = import.meta.glob('./audio/music.json', { eager: true, import: 'default' }) as Record<string, Record<string, { loop: number; lead: number }>>;
export const sounds: SoundSet<JuwelenSound> = {
  sounds: named as Record<JuwelenSound, string>,
  music: Object.fromEntries(Object.entries(Object.values(loops)[0] ?? {}).flatMap(([n, l]) => (named[n] ? [[n, { url: named[n], ...l }]] : []))),
};
