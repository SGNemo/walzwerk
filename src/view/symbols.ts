import { Texture } from 'pixi.js';
import type { SymbolId } from '../core/index.ts';
import type { Skin } from './skins/skin.ts';

export const FONT = "'Chakra Petch', 'Segoe UI', system-ui, sans-serif";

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

/** Square, diamond, triangle, circle, pentagon. */
function corners(shape: number, s: number): Point[] {
  switch (shape) {
    case 0: { const a = s * 0.96, b = s * 0.56; return [[-b, -a], [b, -a], [a, -b], [a, b], [b, a], [-b, a], [-a, b], [-a, -b]]; }
    case 1: return [[0, -s * 1.3], [s, 0], [0, s * 1.3], [-s, 0]];
    case 2: return [[0, -s * 1.2], [s * 1.18, s * 0.88], [-s * 1.18, s * 0.88]];
    case 3: return ring(12, s * 1.04, 0);
    default: return ring(5, s * 1.18);
  }
}

export type Plant = 'leaf' | 'drop' | 'berry' | 'blossom' | 'crown';
/** Outlines of the plant symbols. Round shapes, no cut stones. */
function outline(shape: Plant, s: number): Path2D {
  const p = new Path2D(), round = (x: number, y: number, r: number) => { p.moveTo(x + r, y); p.arc(x, y, r, 0, 7); };
  switch (shape) {
    case 'leaf': // tip to the upper right
      p.moveTo(s * 1.12, -s * 1.12);
      p.bezierCurveTo(s * 1.3, s * 0.35, s * 0.55, s * 1.25, -s * 0.75, s * 0.85);
      p.lineTo(-s * 1.15, s * 1.2);
      p.lineTo(-s * 0.88, s * 0.72);
      p.bezierCurveTo(-s * 1.25, -s * 0.55, -s * 0.35, -s * 1.3, s * 1.12, -s * 1.12);
      break;
    case 'drop':
      p.moveTo(0, -s * 1.42);
      p.bezierCurveTo(s * 0.35, -s * 0.75, s * 1.02, -s * 0.25, s * 1.02, s * 0.3);
      p.arc(0, s * 0.3, s * 1.02, 0, Math.PI);
      p.bezierCurveTo(-s * 1.02, -s * 0.25, -s * 0.35, -s * 0.75, 0, -s * 1.42);
      break;
    case 'berry':
      round(-s * 0.52, -s * 0.36, s * 0.68); round(s * 0.52, -s * 0.36, s * 0.68); round(0, s * 0.46, s * 0.74);
      break;
    case 'blossom':
      for (const [x, y] of ring(6, s * 0.72)) round(x, y, s * 0.52);
      round(0, 0, s * 0.7);
      break;
    default:
      p.moveTo(-s * 1.0, s * 0.95);
      for (const [x, y] of [[-1.28, -0.7], [-0.58, -0.1], [0, -1.25], [0.58, -0.1], [1.28, -0.7], [1.0, 0.95]] as Point[]) p.lineTo(x * s, y * s);
  }
  p.closePath();
  return p;
}

export function plant(g: CanvasRenderingContext2D, shape: Plant, color: string, size: number): void {
  g.save();
  g.lineJoin = 'round';
  const s = size * 0.307, p = outline(shape, s), body = g.createRadialGradient(-s * 0.35, -s * 0.5, 0, 0, 0, s * 1.5);
  body.addColorStop(0, shade(color, 0.55)); body.addColorStop(0.45, color); body.addColorStop(1, shade(color, -0.6));
  // Bright rim below, body on top, so that overlapping circles leave no lines inside.
  g.shadowColor = shade(color, 0, 0.8);
  g.shadowBlur = size * 0.13;
  g.strokeStyle = shade(color, 0.62);
  g.lineWidth = size * 0.045;
  g.stroke(p);
  g.shadowBlur = 0;
  g.fillStyle = body;
  g.fill(p);
  g.lineCap = 'round';
  g.lineWidth = Math.max(1, size * 0.016);
  g.strokeStyle = 'rgba(255,255,255,.4)';
  g.beginPath();
  if (shape === 'leaf') {
    g.moveTo(-s * 0.95, s * 0.95); g.quadraticCurveTo(-s * 0.1, s * 0.2, s * 0.95, -s * 0.95);
    for (const k of [-0.45, 0.05, 0.5]) { g.moveTo(k * s, -k * s + s * 0.1); g.lineTo(k * s - s * 0.12, -k * s - s * 0.5); g.moveTo(k * s, -k * s + s * 0.1); g.lineTo(k * s + s * 0.5, -k * s + s * 0.2); }
  } else if (shape === 'blossom') {
    for (const [x, y] of ring(6, 1, -Math.PI / 2 + Math.PI / 6)) { g.moveTo(x * s * 0.62, y * s * 0.62); g.lineTo(x * s * 0.95, y * s * 0.95); }
  } else if (shape === 'crown') {
    g.moveTo(-s * 0.98, s * 0.6); g.lineTo(s * 0.98, s * 0.6);
  }
  g.stroke();
  // Gloss from the upper left.
  g.fillStyle = 'rgba(255,255,255,.38)';
  g.beginPath();
  if (shape === 'berry') { g.ellipse(-s * 0.72, -s * 0.66, s * 0.2, s * 0.12, -0.7, 0, 7); g.ellipse(s * 0.32, -s * 0.72, s * 0.2, s * 0.12, -0.5, 0, 7); }
  else if (shape === 'drop') g.ellipse(-s * 0.5, -s * 0.12, s * 0.15, s * 0.34, 0.5, 0, 7);
  else if (shape === 'crown') for (const [x, y] of [[-1.28, -0.75], [0, -1.3], [1.28, -0.75]] as Point[]) { g.moveTo(x * s, y * s); g.arc(x * s, y * s, s * 0.17, 0, 7); }
  if (shape === 'crown') g.fillStyle = '#fff6cf';
  g.fill();
  g.restore();
}

function trace(g: CanvasRenderingContext2D, points: Point[], k = 1, dy = 0): void {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x * k, y * k + dy);
  g.closePath();
}

/** Does nothing, so it does not glow. */
export function stone(g: CanvasRenderingContext2D, color: string, size: number): void {
  g.save();
  g.lineJoin = 'round';
  trace(g, ([[-0.24, 0.02], [-0.17, -0.13], [0.02, -0.18], [0.2, -0.1], [0.25, 0.05], [0.13, 0.17], [-0.12, 0.17]] as Point[]).map(([x, y]) => [x * size, y * size]));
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
}

/** Glowing body with an outline and facets that run from the corners to a smaller table in the middle. */
function facets(g: CanvasRenderingContext2D, points: Point[], colors: string[], size: number, table: number, lift = 0): void {
  const s = size * 0.32, body = g.createLinearGradient(-s * 0.7, -s * 1.1, s * 0.7, s * 1.1);
  colors.forEach((c, i) => body.addColorStop(i / (colors.length - 1), c));
  const main = colors[Math.floor(colors.length / 2)]!;
  g.save();
  g.lineJoin = 'round';
  g.shadowColor = main;
  g.shadowBlur = size * 0.12;
  trace(g, points);
  g.fillStyle = body;
  g.fill();
  g.shadowBlur = 0;
  g.lineWidth = Math.max(1, size * 0.012);
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    g.beginPath();
    g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.lineTo(q[0] * table, q[1] * table + lift); g.lineTo(p[0] * table, p[1] * table + lift);
    g.closePath();
    // Light comes from the upper left. Stars alternate instead.
    const light = -(p[0] + q[0]) * 0.5 - (p[1] + q[1]) * 0.8;
    g.fillStyle = !table ? (i % 2 ? 'rgba(90,40,0,.22)' : 'rgba(255,255,255,.28)') : light > 0 ? `rgba(255,255,255,${Math.min(0.42, light / s * 0.24)})` : `rgba(4,6,18,${Math.min(0.42, -light / s * 0.22)})`;
    g.fill();
  });
  if (table) {
    trace(g, points, table, lift);
    g.fillStyle = 'rgba(255,255,255,.13)';
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.stroke();
  }
  trace(g, points);
  g.strokeStyle = 'rgba(255,255,255,.62)';
  g.lineWidth = size * 0.022;
  g.stroke();
  g.restore();
}
function label(g: CanvasRenderingContext2D, text: string, size: number, height: number): void {
  g.save();
  g.lineJoin = 'round';
  g.font = `700 ${Math.round(size * height)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = size * 0.055;
  g.strokeStyle = 'rgba(6,8,22,.82)';
  g.fillStyle = '#ffffff';
  g.strokeText(text, 0, size * 0.012);
  g.fillText(text, 0, size * 0.012);
  g.restore();
}

/** A cut stone, see corners(). */
export function cut(g: CanvasRenderingContext2D, shape: number, color: string, size: number, text = ''): void {
  const s = size * 0.32;
  facets(g, corners(shape, s), [shade(color, 0.45), color, shade(color, -0.45)], size, 0.6, shape === 2 ? s * 0.1 : 0);
  if (text) label(g, text, size, 0.42);
}
export function star(g: CanvasRenderingContext2D, color: string, size: number): void {
  const s = size * 0.32;
  facets(g, ring(10, 1).map(([x, y], i): Point => [x * (i % 2 ? s * 0.62 : s * 1.32), y * (i % 2 ? s * 0.62 : s * 1.32)]), [shade(color, 0.45), color, shade(color, -0.45)], size, 0);
}
export function joker(g: CanvasRenderingContext2D, size: number): void {
  facets(g, corners(1, size * 0.32), ['#7df3ff', '#c9a2ff', '#ffffff', '#ff9ad5', '#ffe58a'], size, 0.6);
  label(g, 'J', size, 0.33);
}

function canvas(px: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(px);
  return [c, c.getContext('2d')!];
}

/** For cards, lobby and rules. */
export function symbolIcon(skin: Skin, id: SymbolId, size: number): HTMLCanvasElement {
  const k = Math.min(3, window.devicePixelRatio || 1), [c, g] = canvas(size * k);
  c.style.width = c.style.height = size + 'px';
  c.setAttribute('aria-hidden', 'true');
  g.scale(k, k);
  g.translate(size / 2, size / 2);
  const { sheet } = skin;
  if (!sheet) { skin.draw(g, id, size * 1.15); return c; }
  let image = sheets.get(sheet.url);
  if (!image) { image = new Image(); image.src = sheet.url; sheets.set(sheet.url, image); }
  const paint = () => g.drawImage(image, sheet.ids.indexOf(id) * sheet.cell, 0, sheet.cell, sheet.cell, -size / 2, -size / 2, size, size);
  if (image.complete && image.naturalWidth) paint();
  else { image.addEventListener('load', paint, { once: true }); image.addEventListener('error', () => skin.draw(g, id, size * 1.15), { once: true }); }
  return c;
}
const sheets = new Map<string, HTMLImageElement>();

export const SYMBOLS: readonly SymbolId[] = ['a', 'b', 'c', 'd', 'e', 'wi', 'sc', 'st'];
export type SymbolTextures = Record<SymbolId, Texture>;

export function symbolTextures(skin: Skin, size: number, resolution: number): SymbolTextures {
  return Object.fromEntries(SYMBOLS.map((id) => {
    const [c, g] = canvas(size * resolution);
    g.translate(c.width / 2, c.height / 2);
    skin.draw(g, id, c.width);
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
