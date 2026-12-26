export type Ease = (x: number) => number;
export const ease = {
  linear: (x) => x,
  in: (x) => x * x * x,
  out: (x) => 1 - (1 - x) ** 3,
  inOut: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  /** Overshoots and settles. */
  back: (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2,
  elastic: (x) => (x === 0 || x === 1 ? x : 2 ** (-9 * x) * Math.sin((x * 8 - 0.75) * ((2 * Math.PI) / 3)) + 1),
} satisfies Record<string, Ease>;

interface Job { t: number; d: number; step(x: number): void; done(): void }

/** Time of one scene. Once stopped, nothing that waits on it ever goes on, so a scene can be dropped at any point. */
export class Clock {
  now = 0;
  speed = 1;
  private jobs: Job[] = [];
  private stopped = false;

  tick(dt: number): void {
    if (this.stopped) return;
    this.now += dt * this.speed;
    for (const j of [...this.jobs]) {
      j.t += dt * this.speed;
      if (j.t < 0) continue;
      j.step(Math.min(1, j.t / j.d));
      if (j.t >= j.d) { this.jobs.splice(this.jobs.indexOf(j), 1); j.done(); }
    }
  }
  /** Calls `step` with 0 to 1 over `d` seconds. */
  run(d: number, step: (x: number) => void, e: Ease = ease.linear, delay = 0): Promise<void> {
    return new Promise((done) => { this.jobs.push({ t: -delay, d: Math.max(d, 1e-4), step: (x) => step(e(x)), done }); });
  }
  wait(d: number): Promise<void> { return this.run(d, () => {}); }
  stop(): void { this.stopped = true; this.jobs = []; }
}
