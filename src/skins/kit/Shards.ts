import { Mesh, MeshGeometry, Texture } from 'pixi.js';

interface Piece { /** Corners seen from the middle of the piece, in pixels. */ c: number[]; x: number; y: number; vx: number; vy: number; g: number; spin: number; flip: number; tilt: number; age: number; life: number; gather: boolean }
export interface Blow {
  /** Middle and width of the picture. */
  x: number; y: number; size: number;
  /** Squares along one side before they are cut in two. */
  cut?: number;
  power?: number; gravity?: number; life?: number;
  /** Point the pieces fly away from, the middle if left out. */
  from?: { x: number; y: number };
  /** Runs backwards: the pieces fly in and form the picture. */
  gather?: boolean;
}

/** Breaks pictures into turning glass triangles. All pictures must be parts of one texture. A single mesh, so hundreds of pieces cost one draw. */
export class Shards {
  readonly mesh: Mesh;
  private readonly at: Float32Array; private readonly uv: Float32Array;
  private readonly pieces: (Piece | null)[]; private next = 0;
  constructor(texture: Texture, max: number) {
    this.at = new Float32Array(max * 6); this.uv = new Float32Array(max * 6); this.pieces = Array.from({ length: max }, () => null);
    this.mesh = new Mesh({ geometry: new MeshGeometry({ positions: this.at, uvs: this.uv, indices: Uint32Array.from({ length: max * 3 }, (_, i) => i) }), texture: new Texture({ source: texture.source }) });
    this.mesh.visible = false;
  }
  burst(tex: Texture, { x, y, size, cut = 3, power = 1, gravity = 1500, life = 0.9, from, gather = false }: Blow): void {
    const { width: sw, height: sh } = tex.source, f = tex.frame, tall = (size * f.height) / f.width, rows = Math.max(1, Math.round((cut * f.height) / f.width));
    const net = Array.from({ length: (cut + 1) * (rows + 1) }, (_, n) => {
      const i = n % (cut + 1), j = Math.floor(n / (cut + 1)), free = (k: number, of: number) => (k > 0 && k < of ? (Math.random() - 0.5) * 0.75 : 0);
      return [(i + free(i, cut)) / cut, (j + free(j, rows)) / rows] as const;
    });
    for (let j = 0; j < rows; j++) for (let i = 0; i < cut; i++) {
      const a = net[j * (cut + 1) + i]!, b = net[j * (cut + 1) + i + 1]!, c = net[(j + 1) * (cut + 1) + i + 1]!, d = net[(j + 1) * (cut + 1) + i]!;
      for (const tri of Math.random() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
        const n = this.next; this.next = (n + 1) % this.pieces.length;
        const mx = (tri[0]![0] + tri[1]![0] + tri[2]![0]) / 3, my = (tri[0]![1] + tri[1]![1] + tri[2]![1]) / 3, px = x + (mx - 0.5) * size, py = y + (my - 0.5) * tall;
        tri.forEach(([u, v], k) => { this.uv[n * 6 + k * 2] = (f.x + u * f.width) / sw; this.uv[n * 6 + k * 2 + 1] = (f.y + v * f.height) / sh; });
        const o = from ?? { x, y }, away = Math.atan2(py - o.y, px - o.x) + (Math.random() - 0.5) * 0.9, v = (120 + Math.random() * 420) * power;
        this.pieces[n] = { c: tri.flatMap(([u, w]) => [(u - mx) * size, (w - my) * tall]), x: px, y: py, vx: Math.cos(away) * v, vy: Math.sin(away) * v - (gather ? 0 : 130 * power), g: gather ? 0 : gravity, spin: (Math.random() - 0.5) * 11, flip: 3 + Math.random() * 12, tilt: Math.random() * 7, age: 0, life: life * (gather ? 1 : 0.7 + Math.random() * 0.6), gather };
      }
    }
    this.mesh.geometry.getBuffer('aUV').update();
  }
  tick(dt: number): void {
    let any = false;
    this.pieces.forEach((p, n) => {
      if (!p) return;
      p.age += dt;
      if (p.age >= p.life) { this.pieces[n] = null; this.at.fill(0, n * 6, n * 6 + 6); return; }
      any = true;
      // Flying in runs the way out backwards and slows down at the end.
      const t = p.gather ? (p.life - p.age) ** 2 / p.life : p.age, k = p.gather ? 1 : 1 - Math.max(0, p.age / p.life - 0.55) / 0.45;
      const drag = p.gather ? t : (1 - Math.exp(-1.3 * t)) / 1.3, x = p.x + p.vx * drag, y = p.y + p.vy * drag + (p.g * t * t) / 2, a = p.spin * t, cos = Math.cos(a) * k, sin = Math.sin(a) * k;
      // Turning around an axis in the picture shows as a squeeze along the other one.
      const w = Math.cos(p.flip * t), ax = Math.cos(p.tilt), ay = Math.sin(p.tilt);
      for (let i = 0; i < 3; i++) {
        const cx = p.c[i * 2]!, cy = p.c[i * 2 + 1]!, d = (cx * ax + cy * ay) * (w - 1), qx = cx + ax * d, qy = cy + ay * d;
        this.at[n * 6 + i * 2] = x + qx * cos - qy * sin; this.at[n * 6 + i * 2 + 1] = y + qx * sin + qy * cos;
      }
    });
    if (any || this.mesh.visible) this.mesh.geometry.getBuffer('aPosition').update();
    this.mesh.visible = any;
  }
  clear(): void { this.pieces.fill(null); this.at.fill(0); this.mesh.visible = false; }
}
