import { Application, Assets } from 'pixi.js';
import { Mixer } from '../skins/kit/Mixer.ts';
import type { SoundSet } from '../skins/kit/Mixer.ts';

/** What the page around a preview needs to know of a scene. */
export interface PreviewScene { root: Application['stage']; resize(w: number, h: number): void; tick(dt: number): void; destroy(): void; hurry(): boolean; readonly middle: number }
export type Moment = readonly [id: string, label: string, run: () => void];

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const money = (cents: number) => (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00a0€';

/** The page around a slot preview: canvas, sound, buttons for the moments, screens in front of the stage. */
export class Shell<S extends PreviewScene> {
  readonly app = new Application(); readonly mixer = new Mixer();
  scene!: S;
  private moments: readonly Moment[] = [];

  async start(sounds: SoundSet<string>, background: number): Promise<void> {
    const stage = $('stage');
    Assets.setPreferences({ preferWorkers: false });
    await this.app.init({ background, resizeTo: stage, antialias: true, autoDensity: true, resolution: Math.min(2, devicePixelRatio || 1), preference: 'webgl' });
    stage.prepend(this.app.canvas); this.mixer.load(sounds);
    this.app.renderer.on('resize', (w: number, h: number) => this.fit(w, h));
    new ResizeObserver(() => this.app.resize()).observe(stage);
    this.app.ticker.add((t) => this.scene?.tick(t.deltaMS / 1000));
    this.app.canvas.addEventListener('pointerdown', () => { this.mixer.unlock(); this.scene.hurry(); });
    document.addEventListener('visibilitychange', () => this.mixer.pause(document.hidden));
    this.volume();
  }
  use(scene: S): S {
    this.scene?.destroy(); this.scene = scene; this.app.stage.addChild(scene.root); this.fit(this.app.screen.width, this.app.screen.height); $('screen').hidden = true; return scene;
  }
  private fit(w: number, h: number): void { if (!this.scene) return; this.scene.resize(w, h); $('screen').style.left = `${Math.max(0, 2 * this.scene.middle - w)}px`; }

  private volume(): void {
    const { mixer } = this, KEY = 'walzwerk-look-ton';
    try { mixer.volume = { ...mixer.volume, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* starts with the usual volume */ }
    for (const k of ['music', 'fx'] as const) {
      const input = $<HTMLInputElement>(k); input.value = String(Math.round(mixer.volume[k] * 100));
      input.addEventListener('input', () => { mixer.unlock(); mixer.setVolume({ [k]: Number(input.value) / 100 }); if (k === 'fx') mixer.play('star1', { gap: 0.25 }); try { localStorage.setItem(KEY, JSON.stringify(mixer.volume)); } catch { /* not stored */ } });
    }
    $('sound').addEventListener('click', () => { mixer.unlock(); const open = $('mixer').hidden; $('mixer').hidden = !open; $('sound').setAttribute('aria-expanded', String(open)); });
  }

  setMoments(moments: readonly Moment[]): void {
    this.moments = moments;
    $('moments').append(...moments.map(([id, label]) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label }); b.dataset.id = id;
      b.addEventListener('click', () => { this.mixer.unlock(); this.show(id); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
      return b;
    }));
    Object.assign(window, { look: { show: (id: string) => this.show(id), app: this.app, shell: this, skip: (s: number) => this.skip(s) } });
  }
  private press(id: string | null): void { for (const b of $('moments').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === id)); }
  show(id: string): void { this.press(id); this.moments.find((m) => m[0] === id)?.[2](); }
  onSpin(run: () => void): void { $('spin').addEventListener('click', () => { this.mixer.unlock(); this.mixer.play('tap'); if (this.scene.hurry()) return; run(); }); }
  free(): void { this.press(null); }
  /** Runs ahead without waiting, for pictures. */
  private async skip(seconds: number): Promise<void> { this.app.ticker.stop(); for (let t = 0; t < seconds; t += 0.02) { this.scene.tick(0.02); for (let i = 0; i < 6; i++) await null; } this.app.render(); }

  /** A screen in front of the stage with one button. */
  screen(label: string, ...parts: (HTMLElement | string)[]): HTMLButtonElement {
    const box = $('screen'), go = Object.assign(document.createElement('button'), { type: 'button', className: 'go', textContent: label });
    box.replaceChildren(...parts.map((p) => (typeof p === 'string' ? Object.assign(document.createElement('p'), { textContent: p }) : p)), go); box.hidden = false;
    go.addEventListener('click', () => { this.mixer.unlock(); this.mixer.play('tap'); box.hidden = true; }, { once: true });
    setTimeout(() => go.focus({ preventScroll: true }), 50);
    return go;
  }
}
export const line = (className: string, text: string) => Object.assign(document.createElement('p'), { className, textContent: text });
