import { Texture } from 'pixi.js';
import type { SymbolId } from '../../core/index.ts';
import { rng32 } from '../../core/index.ts';

/** Placeholder pictures for Wildwuchs, drawn like a comic: fat ink, flat colours, one hard shadow at the lower right. */
export const INK = '#1a0726', INK_N = 0x1a0726;
type G = CanvasRenderingContext2D;
const canvas = (w: number, h: number, draw: (g: G) => void): Texture => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  const g = c.getContext('2d')!;
  g.lineJoin = g.lineCap = 'round';
  draw(g);
  return Texture.from(c);
};
interface Cel { fill: string; shade: string; line?: number; /** Offset of the lit part, the rest lies in shadow. */ dx?: number; dy?: number }
function cel(g: G, p: Path2D, { fill, shade, line = 6, dx = -7, dy = -7 }: Cel): void {
  g.save(); g.clip(p);
  g.fillStyle = shade; g.fill(p);
  g.translate(dx, dy); g.fillStyle = fill; g.fill(p);
  g.restore();
  if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(p); }
}
const oval = (x: number, y: number, rx: number, ry = rx, turn = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, turn, 0, 7); return p; };
const shine = (g: G, x: number, y: number, rx: number, ry: number, turn = -0.6, a = 0.95) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fill(oval(x, y, rx, ry, turn)); };
function star(n: number, R: number, r: number, turn = -Math.PI / 2): Path2D {
  const p = new Path2D();
  for (let i = 0; i < n * 2; i++) { const a = turn + (i * Math.PI) / n, k = i % 2 ? r : R; p.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
  p.closePath();
  return p;
}

// --- symbols, drawn around (0, 0) in a square of 100 ---

function leafShape(g: G, len: number, fat: number, fill: string, shade: string, line = 6): void {
  const p = new Path2D(`M ${-len} 0 C ${-len * 0.62} ${-fat * 1.25} ${len * 0.45} ${-fat * 1.2} ${len} 0 C ${len * 0.45} ${fat * 1.2} ${-len * 0.62} ${fat * 1.25} ${-len} 0 Z`);
  cel(g, p, { fill, shade, line: 0, dx: 0, dy: -fat * 0.98 });
  g.strokeStyle = shade; g.lineWidth = line * 0.7;
  for (const x of [-0.45, -0.05, 0.35]) { g.beginPath(); g.moveTo(len * x, 0); g.lineTo(len * (x + 0.24), -fat * 0.62 * (1 - Math.abs(x) * 0.5)); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = line; g.stroke(p);
  g.beginPath(); g.moveTo(-len * 1.18, 0); g.lineTo(len * 0.72, 0); g.stroke();
}
const DRAW: Record<SymbolId, (g: G) => void> = {
  a(g) { g.rotate(-0.7); leafShape(g, 41, 27, '#8df22c', '#2fa82a'); },
  b(g) {
    cel(g, new Path2D('M 4 -45 C 14 -22 35 -4 35 15 C 35 34 19 45 0 45 C -20 45 -35 33 -35 14 C -35 -6 -8 -20 4 -45 Z'), { fill: '#27d3ff', shade: '#0b7fe0', dx: -8, dy: -7 });
    shine(g, -15, 9, 6.5, 13, 0.35); shine(g, -8, 29, 4, 4);
  },
  c(g) {
    g.save(); g.translate(8, -30); g.rotate(-0.5); leafShape(g, 22, 13, '#8df22c', '#2fa82a', 5); g.restore();
    for (const [x, y, r] of [[-20, -7, 22], [21, -3, 21], [-1, 22, 23]] as const) { cel(g, oval(x, y, r), { fill: '#a045ff', shade: '#5a12c4', dx: -6, dy: -6 }); shine(g, x - 8, y - 8, 6, 4); }
  },
  d(g) {
    for (let i = 0; i < 5; i++) { g.save(); g.rotate((i / 5) * Math.PI * 2 + 0.3); cel(g, oval(0, -26, 19, 21), { fill: '#ff4fa6', shade: '#d3146e', dx: 0, dy: -7 }); g.strokeStyle = '#d3146e'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, -34); g.stroke(); g.restore(); }
    cel(g, oval(0, 0, 16), { fill: '#ffe23a', shade: '#ff9a1a', dx: -4, dy: -4 }); shine(g, -5, -6, 4, 3);
  },
  e(g) {
    cel(g, new Path2D('M -42 -22 L -21 2 L 0 -38 L 21 2 L 42 -22 L 34 36 L -34 36 Z'), { fill: '#ffd21f', shade: '#f08a00', dx: -8, dy: -4 });
    g.fillStyle = '#fff3a0'; g.fill(new Path2D('M -34 -8 L -22 8 L -26 24 L -31 24 Z'));
    for (const [x, y] of [[-42, -24], [0, -40], [42, -24]] as const) cel(g, oval(x, y, 7), { fill: '#ff4fa6', shade: '#d3146e', line: 5, dx: -2, dy: -2 });
    g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(-35, 22); g.lineTo(35, 22); g.stroke();
    cel(g, new Path2D('M 0 -8 L 13 6 L 0 20 L -13 6 Z'), { fill: '#b05cff', shade: '#6a17d6', line: 5, dx: -4, dy: -4 }); shine(g, -4, 2, 3, 3);
  },
  st(g) {
    cel(g, new Path2D('M -36 14 C -40 -8 -22 -27 -2 -29 C 18 -31 38 -12 38 9 C 38 28 22 33 -2 33 C -24 33 -33 30 -36 14 Z'), { fill: '#8794a6', shade: '#566178', dx: -8, dy: -8 });
    g.strokeStyle = '#3d475c'; g.lineWidth = 4; g.stroke(new Path2D('M -6 -2 L 3 6 L -2 15 M 3 6 L 12 8'));
  },
  wi(g) {
    for (let i = 0; i < 8; i++) { g.save(); g.rotate((i / 8) * Math.PI * 2 + 0.2); g.translate(37, 0); leafShape(g, 13, 10, '#8df22c', '#2fa82a', 4); g.restore(); }
    cel(g, oval(0, 0, 36), { fill: '#2fd06a', shade: '#0f8a4c', dx: -5, dy: -5 });
    cel(g, oval(0, 0, 27), { fill: '#ffc21a', shade: '#ff7a00', dx: -5, dy: -6 });
    g.fillStyle = INK; g.fill(new Path2D('M 0 -23 C 10 -8 10 8 0 23 C -10 8 -10 -8 0 -23 Z'));
    shine(g, -12, -11, 7, 5);
  },
  sc(g) {
    for (const a of [-2.5, -0.65, 1.57]) { g.save(); g.rotate(a); g.translate(32, 0); leafShape(g, 17, 12, '#4be04a', '#179a3c', 4); g.restore(); }
    g.lineJoin = 'round';
    const p = star(5, 44, 22); g.strokeStyle = INK; g.lineWidth = 15; g.stroke(p); g.strokeStyle = '#ff8a00'; g.lineWidth = 6; g.stroke(p);
    cel(g, p, { fill: '#fff04a', shade: '#ffbe0a', line: 0, dx: -6, dy: -5 }); shine(g, -9, -13, 6, 4);
  },
};
export const SYMBOL_SIZE = 224;
export const paintSymbol = (id: SymbolId): Texture => canvas(SYMBOL_SIZE, SYMBOL_SIZE, (g) => { g.translate(SYMBOL_SIZE / 2, SYMBOL_SIZE / 2); g.scale(SYMBOL_SIZE / 106, SYMBOL_SIZE / 106); DRAW[id](g); });

// --- plants and wood ---

/** Leaves point upwards, their stalk is in the middle of the lower edge. */
export type PlantKind = 'leaf' | 'fern' | 'monstera' | 'flower' | 'curl' | 'bud';
const GREENS = [['#5fdc3a', '#1f8f3a'], ['#22c46a', '#0b7a56'], ['#b4ee2e', '#4aa526']] as const;
const NEON = [['#ff4fd0', '#a512a8'], ['#25e6d8', '#0a86a8'], ['#a86bff', '#5a1fd0']] as const;
export function paintPlant(kind: PlantKind, neon: boolean, i = 0): Texture {
  const [fill, shade] = (neon ? NEON : GREENS)[i % 3]!;
  return canvas(200, 240, (g) => {
    g.translate(100, 232);
    if (kind === 'leaf') { g.rotate(-Math.PI / 2); g.translate(112, 0); leafShape(g, 98, 54, fill, shade, 9); }
    if (kind === 'fern') {
      g.strokeStyle = INK; g.lineWidth = 16; const spine = new Path2D('M 0 0 C -8 -80 8 -150 0 -200'); g.stroke(spine);
      for (let k = 0; k < 7; k++) for (const s of [-1, 1]) { g.save(); g.translate(0, -30 - k * 26); g.scale(s, 1); g.rotate(-0.55); const l = 40 - k * 4; g.translate(l, 0); cel(g, new Path2D(`M ${-l} 0 C ${-l * 0.4} -17 ${l * 0.5} -15 ${l} 0 C ${l * 0.5} 13 ${-l * 0.4} 13 ${-l} 0 Z`), { fill, shade, line: 7, dx: 0, dy: -9 }); g.restore(); }
      g.strokeStyle = shade; g.lineWidth = 7; g.stroke(spine);
    }
    if (kind === 'monstera') {
      const p = new Path2D('M 0 -34 C -30 -10 -78 -24 -90 -66 L -52 -74 L -94 -92 C -96 -122 -84 -146 -68 -160 L -38 -126 L -50 -178 C -34 -200 -14 -212 0 -220 C 14 -212 34 -200 50 -178 L 38 -126 L 68 -160 C 84 -146 96 -122 94 -92 L 52 -74 L 90 -66 C 78 -24 30 -10 0 -34 Z');
      g.strokeStyle = INK; g.lineWidth = 16; g.stroke(new Path2D('M 0 0 L 0 -40'));
      cel(g, p, { fill, shade, line: 9, dx: -14, dy: -10 }); g.strokeStyle = shade; g.lineWidth = 7; g.stroke(new Path2D('M 0 -30 L 0 -190 M 0 -80 L -56 -52 M 0 -80 L 56 -52 M 0 -115 L -62 -112 M 0 -115 L 62 -112'));
    }
    if (kind === 'flower' || kind === 'bud') {
      g.strokeStyle = INK; g.lineWidth = 18; g.stroke(new Path2D('M 0 0 C -10 -40 6 -80 0 -120')); g.strokeStyle = '#2fa82a'; g.lineWidth = 8; g.stroke(new Path2D('M 0 0 C -10 -40 6 -80 0 -120'));
      g.translate(0, -140);
      const [petal, dark] = ([['#ff4fa6', '#d3146e'], ['#ffd21f', '#f08a00'], ['#ff6a2a', '#c92a12']] as const)[i % 3]!;
      if (kind === 'bud') { cel(g, new Path2D('M 0 30 C -40 20 -34 -30 0 -56 C 34 -30 40 20 0 30 Z'), { fill: petal, shade: dark, line: 9 }); }
      else { for (let k = 0; k < 6; k++) { g.save(); g.rotate((k / 6) * Math.PI * 2); cel(g, oval(0, -48, 28, 34), { fill: petal, shade: dark, line: 9, dx: 0, dy: -10 }); g.restore(); } cel(g, oval(0, 0, 27), { fill: '#fff04a', shade: '#ff9a1a', line: 9 }); }
    }
    if (kind === 'curl') { const p = new Path2D('M 0 0 C -10 -70 -60 -90 -46 -146 C -36 -190 26 -190 28 -146 C 28 -116 -14 -112 -14 -142'); g.strokeStyle = INK; g.lineWidth = 26; g.stroke(p); g.strokeStyle = fill; g.lineWidth = 12; g.stroke(p); }
  });
}
/** A piece of trunk that repeats from top to bottom, wrapped by a vine. */
export const paintTrunk = (): Texture => canvas(96, 384, (g) => {
  g.fillStyle = '#8a4a22'; g.fillRect(0, 0, 96, 384); g.fillStyle = '#b86a2e'; g.fillRect(12, 0, 46, 384); g.fillStyle = '#d98a42'; g.fillRect(20, 0, 14, 384);
  g.strokeStyle = '#5a2a14'; g.lineWidth = 5;
  for (const [x, y, l] of [[38, 30, 70], [66, 120, 90], [30, 190, 60], [58, 270, 80], [40, 330, 40]] as const) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + l / 2, x, y + l); g.stroke(); }
  const vine = new Path2D(); // starts and ends at the same height, so that the pieces fit
  for (let y = -40; y <= 424; y += 8) vine.lineTo(48 + 42 * Math.sin((y / 192) * Math.PI * 2), y);
  g.strokeStyle = INK; g.lineWidth = 24; g.stroke(vine); g.strokeStyle = '#3fc23a'; g.lineWidth = 13; g.stroke(vine); g.strokeStyle = '#a8f04a'; g.lineWidth = 4; g.stroke(vine);
  g.fillStyle = INK; g.fillRect(0, 0, 7, 384); g.fillRect(89, 0, 7, 384);
});
/** The log on top, on which he drums. */
export const paintLog = (cols: number): Texture => canvas(cols * 110 + 190, 110, (g) => {
  const w = cols * 110 + 190;
  cel(g, new Path2D(`M 26 14 L ${w - 26} 10 C ${w - 2} 14 ${w - 2} 92 ${w - 26} 98 L 26 96 C 2 92 2 18 26 14 Z`), { fill: '#c9783a', shade: '#8a4a22', line: 9, dx: 0, dy: -26 });
  g.strokeStyle = '#e8a35a'; g.lineWidth = 8; g.beginPath(); g.moveTo(60, 30); g.lineTo(w - 90, 27); g.stroke();
  g.strokeStyle = '#6a3518'; g.lineWidth = 5; for (let x = 90; x < w - 80; x += 118) { g.beginPath(); g.moveTo(x, 58); g.quadraticCurveTo(x + 34, 50, x + 62, 60); g.stroke(); }
  for (const x of [28, w - 28]) { cel(g, oval(x, 55, 20, 41), { fill: '#f0bf78', shade: '#d0914a', line: 8, dx: -4, dy: -4 }); g.strokeStyle = '#a86a30'; g.lineWidth = 4; g.stroke(oval(x, 55, 9, 22)); }
});
/** The plank at the bottom carries the texts. */
export const paintSign = (cols: number): Texture => canvas(cols * 110 + 190, 150, (g) => {
  const w = cols * 110 + 190;
  cel(g, new Path2D(`M 16 20 L ${w * 0.3} 12 L ${w - 22} 18 L ${w - 8} 70 L ${w - 20} 136 L ${w * 0.55} 142 L 22 134 L 6 80 Z`), { fill: '#7a3f1e', shade: '#54270f', line: 9, dx: 0, dy: -14 });
  g.strokeStyle = '#9c5a2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(40, 32); g.lineTo(w - 50, 30); g.stroke();
  for (const x of [38, w - 40]) for (const y of [46, 108]) cel(g, oval(x, y, 8), { fill: '#ffd21f', shade: '#f08a00', line: 5, dx: -2, dy: -2 });
});

// --- jungle ---

/** Quiet in the middle, plants at the edges. */
export const paintJungle = (free: boolean): Texture => canvas(1400, 1400, (g) => {
  const S = 1400, rnd = rng32(free ? 11 : 5), r = (a: number, b: number) => a + rnd() * (b - a);
  const sky = g.createRadialGradient(S / 2, S * 0.3, 60, S / 2, S * 0.42, S * 0.85);
  for (const [p, c] of (free ? [[0, '#ff5fc8'], [0.28, '#a12bd8'], [0.6, '#3d1190'], [1, '#150540']] : [[0, '#f6ff9a'], [0.22, '#8fe85a'], [0.55, '#14936a'], [1, '#063a4a']]) as [number, string][]) sky.addColorStop(p, c);
  g.fillStyle = sky; g.fillRect(0, 0, S, S);
  // rays as flat wedges, like in a comic
  g.save(); g.translate(S / 2, S * 0.28); g.fillStyle = free ? 'rgba(255,220,90,.13)' : 'rgba(255,255,190,.17)';
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * S * 1.4, Math.sin(a) * S * 1.4); g.lineTo(Math.cos(a + 0.19) * S * 1.4, Math.sin(a + 0.19) * S * 1.4); g.fill(); }
  g.restore();
  // printed dots, bigger towards the edges
  g.fillStyle = free ? 'rgba(20,0,60,.3)' : 'rgba(0,50,60,.24)';
  for (let y = 0, k = 0; y < S; y += 17, k++) for (let x = k % 2 ? 9 : 0; x < S; x += 18) { const d = Math.hypot(x - S / 2, (y - S * 0.36) * 0.9) / S, R = Math.min(9, Math.max(0, d - 0.27) * 17); if (R > 0.8) { g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); } }
  const far = free ? ['#4a14a0', '#5e1bb8'] : ['#0f8060', '#17976a'];
  const kinds: PlantKind[] = ['monstera', 'leaf', 'fern', 'leaf'];
  // hazy shapes at the back
  for (let i = 0; i < 26; i++) { const side = i % 2, x = side ? r(S * 0.72, S) : r(0, S * 0.28), y = r(S * 0.1, S); g.save(); g.translate(x, y); g.rotate((side ? -1 : 1) * r(0.2, 1.5)); g.fillStyle = far[i % 2]!; const l = r(150, 260); g.fill(new Path2D(`M 0 0 C ${-l * 0.45} ${-l * 0.4} ${-l * 0.3} ${-l * 0.9} 0 ${-l} C ${l * 0.3} ${-l * 0.9} ${l * 0.45} ${-l * 0.4} 0 0 Z`)); g.restore(); }
  const plants = kinds.flatMap((k) => [0, 1, 2].map((i) => paintPlant(k, free, i).source.resource as HTMLCanvasElement));
  const put = (x: number, y: number, turn: number, size: number) => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(size, size); g.drawImage(plants[Math.floor(rnd() * plants.length)]!, -100, -232); g.restore(); };
  for (let i = 0; i < 18; i++) { const side = i % 2 ? 1 : -1, y = S * (0.12 + 0.05 * i); put(S / 2 + side * S * r(0.46, 0.54), y, -side * r(0.7, 1.6), r(1, 1.55)); }
  for (let i = 0; i < 13; i++) put((S * (i + 0.5)) / 13, S + r(0, 50), r(-0.4, 0.4), r(0.9, 1.4));
  for (let i = 0; i < 9; i++) put((S * (i + 0.5)) / 9, r(-60, -20), Math.PI + r(-0.5, 0.5), r(0.7, 1.1));
});

/** Small bits: cloud of a pop, splash, speed lines. */
export const paintPuff = (): Texture => canvas(128, 128, (g) => { const p = new Path2D(); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; p.moveTo(64 + Math.cos(a) * 28 + 24, 64 + Math.sin(a) * 28); p.arc(64 + Math.cos(a) * 28, 64 + Math.sin(a) * 28, 24, 0, 7); } g.strokeStyle = INK; g.lineWidth = 12; g.stroke(p); g.fillStyle = '#fff'; g.fill(p); g.fill(oval(64, 64, 34)); });
export const paintSplat = (): Texture => canvas(64, 64, (g) => cel(g, new Path2D('M 32 6 C 40 20 54 28 54 40 C 54 52 44 58 32 58 C 20 58 10 52 10 40 C 10 28 24 20 32 6 Z'), { fill: '#fff', shade: '#b9a8c4', line: 6, dx: -5, dy: -5 }));
export const paintConfetti = (): Texture => canvas(64, 64, (g) => { g.translate(32, 32); leafShape(g, 26, 16, '#ffffff', '#b9a8c4', 5); });
export const paintCoin = (squeeze: number): Texture => canvas(96, 96, (g) => { g.translate(48, 48); const w = 38 * squeeze; cel(g, oval(0, 0, w + 3, 40), { fill: '#ffd21f', shade: '#f08a00', line: 7, dx: -5, dy: -4 }); if (squeeze > 0.4) { g.strokeStyle = '#fff3a0'; g.lineWidth = 5; g.stroke(oval(0, 0, w * 0.68, 27)); } });
export const paintSpeed = (): Texture => canvas(1024, 1024, (g) => {
  const rnd = rng32(3); g.translate(512, 512); g.fillStyle = '#fff';
  for (let i = 0; i < 70; i++) { const a = (i / 70) * Math.PI * 2 + rnd() * 0.05, w = 0.012 + rnd() * 0.03, from = 230 + rnd() * 160; g.beginPath(); g.moveTo(Math.cos(a) * from, Math.sin(a) * from); g.lineTo(Math.cos(a - w) * 730, Math.sin(a - w) * 730); g.lineTo(Math.cos(a + w) * 730, Math.sin(a + w) * 730); g.fill(); }
});
/** Jagged bubble behind a shouted word. */
export const paintBurst = (fill: string, edge: string, spikes = 17): Texture => canvas(900, 560, (g) => {
  const rnd = rng32(spikes); g.translate(450, 280);
  const shape = (k: number) => { const p = new Path2D(), q = rng32(spikes); for (let i = 0; i < spikes * 2; i++) { const a = (i / spikes) * Math.PI, R = (i % 2 ? 0.7 : 0.9 + q() * 0.12) * k; p.lineTo(Math.cos(a) * 425 * R, Math.sin(a) * 262 * R); } p.closePath(); return p; };
  g.lineJoin = 'miter'; g.fillStyle = edge; g.fill(shape(1)); g.strokeStyle = INK; g.lineWidth = 13; g.stroke(shape(1));
  const inner = shape(0.82); g.fillStyle = fill; g.fill(inner); g.save(); g.clip(inner); g.fillStyle = edge; g.globalAlpha = 0.4;
  for (let y = -260, k = 0; y < 270; y += 17, k++) for (let x = -430 + (k % 2) * 9; x < 430; x += 18) { const R = Math.max(0, (y + 40) / 34) + rnd() * 0.01; if (R > 0.6) { g.beginPath(); g.arc(x, y, Math.min(8, R), 0, 7); g.fill(); } }
  g.restore();
});
