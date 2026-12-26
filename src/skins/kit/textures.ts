import { Texture } from 'pixi.js';

function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): Texture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  return Texture.from(c);
}
const radial = (size: number, stops: readonly (readonly [number, string])[]) => paint(size, size, (g) => {
  const r = size / 2, f = g.createRadialGradient(r, r, 0, r, r, r);
  for (const [p, c] of stops) f.addColorStop(p, c);
  g.fillStyle = f;
  g.fillRect(0, 0, size, size);
});

/** Soft light for all slots. White, so that it can be tinted. */
export const light = {
  glow: radial(128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.55)'], [0.6, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]),
  spark: radial(32, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,.9)'], [0.55, 'rgba(255,255,255,.25)'], [1, 'rgba(255,255,255,0)']]),
  /** Streak that points along +x. */
  streak: paint(128, 16, (g) => {
    const f = g.createLinearGradient(0, 0, 128, 0);
    f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(0.8, 'rgba(255,255,255,.9)'); f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f; g.beginPath(); g.ellipse(64, 8, 64, 5, 0, 0, 7); g.fill();
  }),
  /** Light and dark from left to right over a round drum, dark at top and bottom. */
  drum: paint(4, 256, (g) => {
    const f = g.createLinearGradient(0, 0, 0, 256);
    f.addColorStop(0, 'rgba(0,0,0,.92)'); f.addColorStop(0.16, 'rgba(0,0,0,.42)'); f.addColorStop(0.36, 'rgba(0,0,0,0)');
    f.addColorStop(0.64, 'rgba(0,0,0,0)'); f.addColorStop(0.84, 'rgba(0,0,0,.42)'); f.addColorStop(1, 'rgba(0,0,0,.92)');
    g.fillStyle = f; g.fillRect(0, 0, 4, 256);
  }),
  shade: radial(256, [[0, 'rgba(0,0,0,.55)'], [0.5, 'rgba(0,0,0,.72)'], [1, 'rgba(0,0,0,.9)']]),
  rays: paint(1024, 1024, (g) => {
    g.translate(512, 512);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 512);
    f.addColorStop(0, 'rgba(255,255,255,.95)'); f.addColorStop(0.35, 'rgba(255,255,255,.35)'); f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f; g.filter = 'blur(5px)';
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, w = i % 3 === 0 ? 0.11 : i % 3 === 1 ? 0.05 : 0.08;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 512, a - w, a + w); g.fill();
    }
  }),
  ring: radial(256, [[0, 'rgba(255,255,255,0)'], [0.72, 'rgba(255,255,255,0)'], [0.86, 'rgba(255,255,255,.95)'], [0.93, 'rgba(255,255,255,.3)'], [1, 'rgba(255,255,255,0)']]),
};
