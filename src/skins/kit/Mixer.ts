export interface Track { url: string; /** Length of the loop in seconds, 0 for a piece that plays once. The file carries a bit of the loop again before and after it. */ loop: number; lead: number }
export interface SoundSet<K extends string> { sounds: Record<K, string>; music: Record<string, Track> }

/** Music and effects of one slot with a volume each. Files are read on the first tap, before that everything stays silent. */
export class Mixer {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private buses!: { music: GainNode; duck: GainNode; fx: GainNode };
  private readonly buffers = new Map<string, Promise<AudioBuffer>>();
  private readonly last = new Map<string, number>();
  private playing: { name: string; source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private wanted: string | null = null;
  private loops = new Map<string, { source: AudioBufferSourceNode; gain: GainNode }>();
  volume = { music: 0.7, fx: 0.9 };
  private muted = false;
  private set: SoundSet<string> | null = null;

  /** Must be called from a tap. */
  unlock(): void {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext()), limit = ctx.createDynamicsCompressor();
      Object.assign(limit.threshold, { value: -5 }); limit.ratio.value = 16; limit.attack.value = 0.002; limit.release.value = 0.18; limit.knee.value = 3;
      this.master = ctx.createGain();
      this.buses = { music: ctx.createGain(), duck: ctx.createGain(), fx: ctx.createGain() };
      this.buses.duck.connect(this.buses.music).connect(this.master);
      this.buses.fx.connect(this.master);
      this.master.connect(limit).connect(ctx.destination);
      this.setVolume({});
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
    if (this.set) this.load(this.set);
  }
  /** Silence while the page is hidden. */
  pause(on: boolean): void { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }
  load(set: SoundSet<string>): void {
    this.set = set;
    if (!this.ctx) return;
    for (const url of [...Object.values(set.sounds), ...Object.values(set.music).map((m) => m.url)]) void this.buffer(url);
    if (this.wanted && this.playing?.name !== this.wanted) void this.music(this.wanted);
  }
  setVolume(v: Partial<Mixer['volume']>): void {
    Object.assign(this.volume, v);
    if (!this.ctx) return;
    // Squared, because that is how the ear hears a slider.
    for (const k of ['music', 'fx'] as const) this.buses[k].gain.setTargetAtTime(this.muted ? 0 : this.volume[k] ** 2, this.ctx.currentTime, 0.03);
  }
  mute(on: boolean): void { this.muted = on; this.setVolume({}); }
  private buffer(url: string): Promise<AudioBuffer> {
    let b = this.buffers.get(url);
    if (!b) {
      const { ctx } = this;
      b = fetch(url).then((r) => r.arrayBuffer()).then((a) => ctx!.decodeAudioData(a));
      b.catch(() => this.buffers.delete(url));
      this.buffers.set(url, b);
    }
    return b;
  }
  play(name: string, { rate = 1, volume = 1, pan = 0, gap = 0.03, delay = 0 } = {}): void {
    const url = this.set?.sounds[name], { ctx } = this;
    if (!url || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - (this.last.get(name) ?? -1) < gap) return;
    this.last.set(name, now);
    void this.buffer(url).then((buffer) => {
      if (ctx.currentTime - now > 0.25) return; // still loading: too late is worse than silent
      const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
      s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = volume; p.pan.value = pan;
      s.connect(g).connect(p).connect(this.buses.fx);
      s.start(ctx.currentTime + delay);
    }, () => {});
  }
  /** An effect that goes on until end(). */
  async hold(name: string, volume = 1): Promise<void> {
    const url = this.set?.sounds[name], { ctx } = this;
    if (!url || !ctx || ctx.state !== 'running' || this.loops.has(name)) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    this.loops.set(name, { source, gain });
    gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.08);
    source.connect(gain).connect(this.buses.fx);
    source.loop = true;
    try { source.buffer = await this.buffer(url); if (this.loops.get(name)?.source === source) source.start(); } catch { this.loops.delete(name); }
  }
  end(name: string, fade = 0.12): void {
    const l = this.loops.get(name);
    if (!l || !this.ctx) return;
    this.loops.delete(name);
    l.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    l.gain.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3);
    if (l.source.buffer) try { l.source.stop(this.ctx.currentTime + fade * 2); } catch { /* never started */ }
  }
  endAll(): void { for (const n of [...this.loops.keys()]) this.end(n); this.duck(1); }
  /** Lowers the music so that a win can be heard. */
  duck(to: number, time = 0.15): void { if (this.ctx) this.buses.duck.gain.setTargetAtTime(to, this.ctx.currentTime, time); }

  async music(name: string | null): Promise<void> {
    this.wanted = name;
    const { ctx } = this;
    if (!ctx || this.playing?.name === name) return;
    const old = this.playing, t = ctx.currentTime;
    this.playing = null;
    if (old) { old.gain.gain.setTargetAtTime(0, t, 0.18); old.source.stop(t + 1); }
    const track = name && this.set?.music[name];
    if (!track) return;
    try {
      const buffer = await this.buffer(track.url);
      if (this.wanted !== name || this.playing) return;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer; source.loop = track.loop > 0;
      source.loopStart = track.lead; source.loopEnd = track.lead + track.loop;
      gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(1, ctx.currentTime + (track.loop ? 0.4 : 0.005));
      source.connect(gain).connect(this.buses.duck);
      source.start(0, track.lead);
      this.playing = { name: name!, source, gain };
    } catch { /* plays without music */ }
  }
}
