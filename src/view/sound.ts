type Wave = OscillatorType;
const PENTA = [0, 2, 4, 7, 9];
/** Pentatonic scale from C4 upwards, so that anything played together fits. */
const note = (i: number) => 262 * 2 ** (Math.min(34, PENTA[i % 5]! + 12 * Math.floor(i / 5)) / 12);

/** All sounds are made in code. Browsers only allow them after the first tap, see unlock(). */
export class Sound {
  on = true;
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  /** 0 to 1 */
  private level = 0.9;
  private lastCoin = 0;

  unlock(): void {
    if (!this.on) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        const master = this.ctx.createGain(), limit = this.ctx.createDynamicsCompressor();
        master.gain.value = this.level ** 2 * 1.1;
        master.connect(limit).connect(this.ctx.destination);
        this.out = master;
      }
      if (this.ctx.state !== 'running') void this.ctx.resume();
    } catch { this.ctx = null; }
  }

  setVolume(level: number): void { this.level = level; if (this.out) this.out.gain.value = level ** 2 * 1.1; }

  private tone(freq: number, length: number, wave: Wave = 'triangle', volume = 0.06, delay = 0, slideTo?: number): void {
    const { ctx, out } = this;
    if (!this.on || !ctx || !out || ctx.state !== 'running') return;
    const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime + delay;
    o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + length);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.linearRampToValueAtTime(volume, t + 0.008);
    v.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(v).connect(out);
    o.start(t);
    o.stop(t + length + 0.03);
  }
  private run(notes: number[], step: number, length: number, wave: Wave, volume: number, delay = 0): void {
    notes.forEach((n, i) => this.tone(note(n), i === notes.length - 1 ? length * 2.2 : length, wave, volume, delay + i * step));
  }

  spin(hot: boolean): void { this.tone(hot ? 260 : 170, 0.12, 'sine', 0.05, 0, hot ? 420 : 250); }
  reel(c: number): void { this.tone(150 + c * 14, 0.07, 'triangle', 0.09, 0, 90); }
  star(n: number): void { this.tone(note(8 + n * 2), 0.35, 'sine', 0.09); this.tone(note(10 + n * 2), 0.3, 'sine', 0.05, 0.05); }
  /** Climbs with the multiplier. */
  win(mult: number, hot: boolean): void {
    const i = Math.min(14, mult * 2 - 2 + (hot ? 3 : 0));
    this.tone(note(i), 0.22, 'triangle', 0.1);
    this.tone(note(i + 2), 0.28, 'triangle', 0.07, 0.06);
    this.tone(note(i) / 2, 0.2, 'sine', 0.08);
  }
  coin(): void {
    const now = performance.now();
    if (now - this.lastCoin < 45) return;
    this.lastCoin = now;
    this.tone(1900 + Math.random() * 500, 0.07, 'sine', 0.025);
  }
  sticky(): void { this.tone(880, 0.2, 'triangle', 0.08); this.tone(1320, 0.3, 'sine', 0.05, 0.07); }
  /** A new row locks in: a thump below, and a note that climbs with the height. */
  grow(row: number, full: boolean): void {
    this.tone(120, 0.28, 'sine', 0.2, 0, 42);
    this.tone(70, 0.16, 'sawtooth', 0.05, 0, 190);
    this.run([row * 2 - 1, row * 2 + 1], 0.09, 0.24, 'triangle', 0.1, 0.05);
    if (full) this.run([10, 12, 14], 0.09, 0.3, 'square', 0.05, 0.22);
  }
  shrink(): void { this.tone(420, 0.35, 'sine', 0.06, 0, 110); }
  free(): void { this.run([4, 6, 7, 9, 12], 0.11, 0.2, 'square', 0.045); this.tone(80, 0.9, 'sawtooth', 0.05, 0, 320); }
  party(level: number): void {
    this.run(level > 1 ? [5, 7, 9, 10, 12, 14] : [5, 7, 10, 12], 0.1, 0.22, 'square', 0.045);
    this.run(level > 1 ? [10, 12, 14] : [10, 12], 0.12, 0.4, 'triangle', 0.07, 0.35);
  }
  buy(): void { this.tone(440, 0.09, 'square', 0.04); this.tone(660, 0.12, 'square', 0.04, 0.06); }
  built(): void { this.run([5, 7, 9, 12], 0.08, 0.18, 'triangle', 0.09); }
  ready(): void { this.tone(note(9), 0.12, 'sine', 0.05); this.tone(note(11), 0.2, 'sine', 0.05, 0.08); }
  goal(): void {
    this.run([5, 7, 9, 10, 9, 10, 12, 14], 0.13, 0.26, 'square', 0.045);
    this.run([0, 2, 5], 0.35, 0.6, 'triangle', 0.1);
  }
}
