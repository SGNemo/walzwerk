import { Texture } from 'pixi.js';
import { COMMON, PAY, VAL } from '../core/index.ts';
import type { MachineDef, PaySymbol, SymbolId } from '../core/index.ts';

export const FONT = "'Chakra Petch', 'Segoe UI', system-ui, sans-serif";

export const isPay = (id: SymbolId): id is PaySymbol => id in VAL;
export const lookOf = (def: MachineDef, id: SymbolId) => (isPay(id) ? def.sym[id] : COMMON[id]);

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Mixes a colour with white (k > 0) or with near black (k < 0). */
function shade(hex: string, k: number, alpha = 1): string {
  const to = k > 0 ? 255 : 8;
  const [r, g, b] = channels(hex).map((x) => Math.round(x + (to - x) * Math.abs(k)));
  return `rgba(${r},${g},${b},${alpha})`;
}

type Point = [number, number];
const ring = (n: number, r: number, turn = -Math.PI / 2): Point[] =>
  Array.from({ length: n }, (_, i) => [Math.cos(turn + (i * 2 * Math.PI) / n) * r, Math.sin(turn + (i * 2 * Math.PI) / n) * r]);

/** Same families as in the prototype: square, diamond, triangle, circle, pentagon. */
function corners(shape: number, s: number): Point[] {
  switch (shape) {
    case 0: { const a = s * 0.96, b = s * 0.56; return [[-b, -a], [b, -a], [a, -b], [a, b], [b, a], [-b, a], [-a, b], [-a, -b]]; }
    case 1: return [[0, -s * 1.3], [s, 0], [0, s * 1.3], [-s, 0]];
    case 2: return [[0, -s * 1.2], [s * 1.18, s * 0.88], [-s * 1.18, s * 0.88]];
    case 3: return ring(12, s * 1.04, 0);
    default: return ring(5, s * 1.18);
  }
}

function trace(g: CanvasRenderingContext2D, points: Point[], k = 1, dy = 0): void {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x * k, y * k + dy);
  g.closePath();
}

/** Draws one symbol around (0, 0) into a square of `size`. */
export function drawSymbol(g: CanvasRenderingContext2D, def: MachineDef, id: SymbolId, size: number, value?: number): void {
  const { color } = lookOf(def, id);
  g.save();
  g.lineJoin = 'round';
  if (id === 'st') { // does nothing, so it does not glow
    const p: Point[] = [[-0.24, 0.02], [-0.17, -0.13], [0.02, -0.18], [0.2, -0.1], [0.25, 0.05], [0.13, 0.17], [-0.12, 0.17]].map(([x, y]) => [x! * size, y! * size]);
    trace(g, p);
    g.fillStyle = shade(color, -0.45);
    g.strokeStyle = shade(color, -0.1);
    g.lineWidth = size * 0.02;
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-size * 0.08, -size * 0.14); g.lineTo(-size * 0.02, size * 0.0); g.lineTo(-size * 0.09, size * 0.1);
    g.moveTo(-size * 0.02, 0); g.lineTo(size * 0.12, size * 0.04);
    g.stroke();
    g.restore();
    return;
  }

  const s = size * 0.32;
  const points = id === 'sc'
    ? ring(10, 1).map(([x, y], i): Point => [x * (i % 2 ? s * 0.62 : s * 1.32), y * (i % 2 ? s * 0.62 : s * 1.32)])
    : corners(id === 'wi' ? 1 : def.sym[id].shape, s);
  const ember = def.ui.look === 'ember' && isPay(id);

  // Body with its own light around it.
  let body: CanvasGradient;
  if (id === 'wi') {
    body = g.createLinearGradient(-s, -s, s, s);
    ['#7df3ff', '#c9a2ff', '#ffffff', '#ff9ad5', '#ffe58a'].forEach((c, i) => body.addColorStop(i / 4, c));
  } else if (ember) {
    body = g.createRadialGradient(0, s * 0.25, 0, 0, s * 0.1, s * 1.35);
    body.addColorStop(0, shade(color, 0.75)); body.addColorStop(0.4, color); body.addColorStop(1, shade(color, -0.62));
  } else {
    body = g.createLinearGradient(-s * 0.6, -s * 1.2, s * 0.6, s * 1.2);
    body.addColorStop(0, shade(color, 0.45)); body.addColorStop(0.5, color); body.addColorStop(1, shade(color, -0.45));
  }
  g.shadowColor = shade(color, 0, 0.75);
  g.shadowBlur = size * 0.13;
  trace(g, points);
  g.fillStyle = body;
  g.fill();
  g.shadowBlur = 0;

  // Facets: from the corners to a smaller table in the middle.
  const table = id === 'sc' ? 0 : 0.6, lift = isPay(id) && def.sym[id].shape === 2 ? s * 0.1 : 0;
  g.lineWidth = Math.max(1, size * 0.012);
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    g.beginPath();
    g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.lineTo(q[0] * table, q[1] * table + lift); g.lineTo(p[0] * table, p[1] * table + lift);
    g.closePath();
    // Light comes from the upper left.
    const light = -(p[0] + q[0]) * 0.5 - (p[1] + q[1]) * 0.8;
    g.fillStyle = light > 0 ? `rgba(255,255,255,${Math.min(0.42, light / s * 0.24)})` : `rgba(4,6,18,${Math.min(0.42, -light / s * 0.22)})`;
    if (id === 'sc') g.fillStyle = i % 2 ? 'rgba(90,40,0,.22)' : 'rgba(255,255,255,.28)';
    g.fill();
  });
  if (table) {
    trace(g, points, table, lift);
    g.fillStyle = ember ? shade(color, 0.5, 0.28) : 'rgba(255,255,255,.13)';
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.stroke();
  }
  trace(g, points);
  g.strokeStyle = shade(color, 0.62);
  g.lineWidth = size * 0.022;
  g.stroke();

  if (isPay(id) || id === 'wi') {
    g.font = `700 ${Math.round(size * (id === 'wi' ? 0.33 : 0.28))}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = size * 0.055;
    g.strokeStyle = 'rgba(6,8,22,.82)';
    g.fillStyle = '#ffffff';
    const label = id === 'wi' ? 'J' : String(value ?? VAL[id]), y = size * (isPay(id) && def.sym[id].shape === 2 ? 0.075 : 0.012);
    g.strokeText(label, 0, y);
    g.fillText(label, 0, y);
  }
  g.restore();
}

function canvas(px: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(px);
  return [c, c.getContext('2d')!];
}

/** For the panel and the rules. */
export function symbolIcon(def: MachineDef, id: SymbolId, size: number, value?: number): HTMLCanvasElement {
  const k = Math.min(3, window.devicePixelRatio || 1), [c, g] = canvas(size * k);
  c.style.width = c.style.height = size + 'px';
  c.setAttribute('aria-hidden', 'true');
  g.scale(k, k);
  g.translate(size / 2, size / 2);
  drawSymbol(g, def, id, size * 1.15, value);
  return c;
}

export type SymbolTextures = Record<SymbolId, Texture>;

export function symbolTextures(def: MachineDef, size: number, resolution: number, val: Record<PaySymbol, number>): SymbolTextures {
  return Object.fromEntries(([...PAY, 'wi', 'sc', 'st'] as SymbolId[]).map((id) => {
    const [c, g] = canvas(size * resolution);
    g.translate(c.width / 2, c.height / 2);
    drawSymbol(g, def, id, c.width, isPay(id) ? val[id] : undefined);
    return [id, Texture.from({ resource: c, resolution, autoGenerateMipmaps: false }, true)];
  })) as SymbolTextures;
}

/** Shared light and coin textures, white where they get tinted. */
export function effectTextures() {
  const [glow, g] = canvas(128);
  const soft = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  soft.addColorStop(0, 'rgba(255,255,255,1)'); soft.addColorStop(0.25, 'rgba(255,255,255,.42)'); soft.addColorStop(0.6, 'rgba(255,255,255,.1)'); soft.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = soft;
  g.fillRect(0, 0, 128, 128);

  const [spark, k] = canvas(32);
  const s = k.createRadialGradient(16, 16, 0, 16, 16, 16);
  s.addColorStop(0, 'rgba(255,255,255,1)'); s.addColorStop(0.35, 'rgba(255,255,255,.9)'); s.addColorStop(1, 'rgba(255,255,255,0)');
  k.fillStyle = s;
  k.fillRect(0, 0, 32, 32);

  const [coin, m] = canvas(64);
  m.translate(32, 32);
  const gold = m.createLinearGradient(-24, -28, 24, 28);
  gold.addColorStop(0, '#fff3b8'); gold.addColorStop(0.45, '#ffc83d'); gold.addColorStop(1, '#b86a08');
  m.fillStyle = gold;
  m.beginPath(); m.arc(0, 0, 28, 0, 7); m.fill();
  m.strokeStyle = '#8a4b00'; m.lineWidth = 2.5;
  m.beginPath(); m.arc(0, 0, 20, 0, 7); m.stroke();
  m.fillStyle = '#fff0b0';
  trace(m, corners(1, 9)); m.fill();

  const [rays, r] = canvas(512);
  r.translate(256, 256);
  const beam = r.createRadialGradient(0, 0, 20, 0, 0, 256);
  beam.addColorStop(0, 'rgba(255,255,255,.75)'); beam.addColorStop(1, 'rgba(255,255,255,0)');
  r.fillStyle = beam;
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7, w = i % 2 ? 0.07 : 0.13;
    r.beginPath(); r.moveTo(0, 0); r.arc(0, 0, 256, a - w, a + w); r.closePath(); r.fill();
  }
  return { glow: Texture.from(glow), spark: Texture.from(spark), coin: Texture.from(coin), rays: Texture.from(rays) };
}
export type EffectTextures = ReturnType<typeof effectTextures>;
