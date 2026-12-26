import { Graphics, Text, Container } from 'pixi.js';
import type { Renderer, Texture } from 'pixi.js';
import { COMMON, PAY, VAL } from '../core/index.ts';
import type { MachineDef, PaySymbol, SymbolId } from '../core/index.ts';

export const FONT = "'Chakra Petch', 'Segoe UI', system-ui, sans-serif";

const isPay = (id: SymbolId): id is PaySymbol => id in VAL;
export const lookOf = (def: MachineDef, id: SymbolId) => (isPay(id) ? def.sym[id] : COMMON[id]);

/** Same outlines as in the prototype: square, diamond, triangle, circle, pentagon. */
function outline(g: Graphics, shape: number, s: number): Graphics {
  switch (shape) {
    case 0: return g.roundRect(-s, -s, s * 2, s * 2, s * 0.25);
    case 1: return g.poly([0, -s * 1.3, s, 0, 0, s * 1.3, -s, 0]);
    case 2: return g.poly([0, -s * 1.15, s * 1.1, s * 0.85, -s * 1.1, s * 0.85]);
    case 3: return g.circle(0, 0, s);
    default: return g.regularPoly(0, 0, s * 1.15, 5);
  }
}

function draw(def: MachineDef, id: SymbolId, size: number): Container {
  const box = new Container();
  // Invisible, so that every texture is the same size and stays centred.
  box.addChild(new Graphics().rect(-size / 2, -size / 2, size, size).fill({ color: 0, alpha: 0 }));
  const g = box.addChild(new Graphics());
  const { color } = lookOf(def, id);
  const path = () => {
    if (id === 'st') return g.ellipse(0, 0, size * 0.24, size * 0.17);
    if (id === 'sc') return g.star(0, 0, 5, size * 0.34, size * 0.15);
    if (id === 'wi') return outline(g, 1, size * 0.28);
    return outline(g, def.sym[id].shape, size * 0.27);
  };
  if (id === 'st') { // stones do nothing, so they do not glow
    path().fill({ color, alpha: 0.35 }).stroke({ color, width: size * 0.02 });
    return box;
  }
  for (const [width, alpha] of [[0.17, 0.06], [0.12, 0.09], [0.08, 0.16]] as const) {
    path().stroke({ color, width: size * width, alpha, join: 'round' });
  }
  path().fill({ color, alpha: 0.24 }).stroke({ color, width: size * 0.035, join: 'round' });
  if (isPay(id)) {
    const label = box.addChild(new Text({ text: String(VAL[id]), style: { fontFamily: FONT, fontWeight: '600', fontSize: size * 0.24, fill: '#ffffff' } }));
    label.anchor.set(0.5);
    label.y = def.sym[id].shape === 2 ? size * 0.07 : 0;
  }
  return box;
}

export function symbolTextures(renderer: Renderer, def: MachineDef, size: number): Record<SymbolId, Texture> {
  const ids: SymbolId[] = [...PAY, 'wi', 'sc', 'st'];
  return Object.fromEntries(ids.map((id) => {
    const box = draw(def, id, size);
    const texture = renderer.generateTexture({ target: box, resolution: renderer.resolution, antialias: true });
    box.destroy({ children: true });
    return [id, texture];
  })) as Record<SymbolId, Texture>;
}
