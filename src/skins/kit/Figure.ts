import { Container, MeshPlane } from 'pixi.js';
import type { Texture } from 'pixi.js';

/** Net over the picture that bends it. */
const NX = 17, NY = 25;
/** One pose. hair: how freely each point of the net moves, 0 to 1, empty for none. gem: a point to follow, as shares of the picture. */
export interface Pose { tex: Texture; hair: readonly number[]; gem: readonly [number, number] | null }

/** A painted person that breathes and leans, whose hair moves, and who changes to a second pose for a while. Stands on (x, y). */
export class Figure extends Container {
  private readonly poses: { pose: Pose; mesh: MeshPlane }[];
  private time = 0; private left = 0; private pop = 0; private hop = 0; private shown = 0;
  /** Height in pixels of the first pose. */
  tall = 100;
  calm = false;
  constructor(body: Pose, cheer: Pose | null) {
    super();
    this.poses = [body, cheer].flatMap((pose) => (pose ? [{ pose, mesh: this.addChild(new MeshPlane({ texture: pose.tex, verticesX: NX, verticesY: NY })) }] : []));
    this.poses.forEach((p, i) => { p.mesh.visible = i === 0; });
  }
  get wide(): number { const t = this.poses[0]!.pose.tex; return (this.tall * t.width) / t.height; }
  /** Second pose for some seconds. Without one she only jumps. */
  cheer(seconds: number): void { this.left = Math.max(this.left, seconds); this.jump(); }
  jump(): void { this.hop = 1; }
  rest(): void { this.left = 0; }
  /** Where the gem is, seen from the parent. */
  gem(): { x: number; y: number } | null {
    const { pose, mesh } = this.poses[this.shown]!;
    return pose.gem && { x: this.x + mesh.x + pose.gem[0] * pose.tex.width * mesh.scale.x, y: this.y + mesh.y + pose.gem[1] * pose.tex.height * mesh.scale.y };
  }
  tick(dt: number): void {
    const t = (this.time += dt), k = this.calm ? 0 : 1;
    this.left = Math.max(0, this.left - dt); this.hop = Math.max(0, this.hop - dt * 1.6); this.pop = Math.max(0, this.pop - dt * 3.2);
    const want = this.left > 0 && this.poses[1] ? 1 : 0;
    if (want !== this.shown) { this.shown = want; this.pop = 1; this.poses.forEach((p, i) => { p.mesh.visible = i === want; }); }
    const { pose, mesh } = this.poses[want]!, { width: tw, height: th } = pose.tex, g = mesh.geometry, p = g.positions;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const u = i / (NX - 1), v = j / (NY - 1), n = j * NX + i, up = (1 - v) ** 1.5, breath = Math.sin(t * 1.55), h = pose.hair[n] ?? 0;
      const chest = (u - 0.5) * 0.011 * breath * Math.exp(-(((v - 0.42) / 0.16) ** 2)), wind = h * (0.014 * Math.sin(t * 2.1 - u * 7 + v * 4) + 0.007 * Math.sin(t * 3.7 - u * 12));
      p[n * 2] = u * tw + k * tw * (0.012 * up * Math.sin(t * 0.9) + chest + wind);
      p[n * 2 + 1] = v * th + k * (tw * h * 0.014 * Math.sin(t * 2.5 - u * 9 + v * 3) - th * 0.0065 * breath * (1 - v));
    }
    g.getBuffer('aPosition').update();
    const hop = Math.sin(this.hop * Math.PI) * 0.03 * k, s = (this.tall / th) * (1 + 0.06 * Math.sin(this.pop * Math.PI) * k);
    mesh.scale.set(s * (1 - hop * 0.4), s * (1 + hop)); mesh.position.set((-tw * mesh.scale.x) / 2, -th * mesh.scale.y);
  }
}
