import type { Place } from '../core/index.ts';
import { money } from '../view/format.ts';
import { $, make, paint, setText } from './dom.ts';

/** Start screen and summary of the free spins, in front of the reels. */
export class Overlay {
  private shown = '';
  private hint: HTMLElement | null = null;
  private readonly go: () => void;
  constructor(go: () => void) { this.go = go; }

  update(p: Place): void {
    const { slot, def } = p, phase = slot.phase === 'offer' || slot.phase === 'summary' ? slot.phase : '', box = $('overlay');
    const key = phase && phase + p.index;
    if (key !== this.shown) {
      this.shown = key;
      box.hidden = !phase;
      if (phase) this.open(box, p, phase);
    }
    if (!phase || !this.hint) return;
    const left = slot.countdown;
    setText(this.hint, left === null ? '' : `${phase === 'offer' ? 'Startet' : 'Weiter'} von allein in ${Math.ceil(left)}\u00a0s`);
    paint(box, def);
  }

  private open(box: HTMLElement, { slot, def, bet }: Place, phase: 'offer' | 'summary'): void {
    const button = make('button', { type: 'button', className: 'main', textContent: phase === 'offer' ? 'Freispiele starten' : 'Weiter' });
    button.addEventListener('click', this.go);
    this.hint = make('p', { className: 'hint' });
    box.className = phase;
    box.replaceChildren(make('div', {}, ...(phase === 'offer'
      ? [make('p', { className: 'over', textContent: def.freeName }), make('h2', {}, make('b', { textContent: String(slot.left) }), make('span', { textContent: ` ${slot.left === 1 ? 'Freispiel' : 'Freispiele'}` })), make('p', { textContent: def.freeText })]
      : [make('p', { className: 'over', textContent: `Gewonnen in ${slot.played === 1 ? 'einem Freispiel' : `${slot.played} Freispielen`}` }), make('h2', { className: 'sum', textContent: money(slot.freeSum) }), make('p', { textContent: slot.freeSum ? `Das ${Math.round(slot.freeSum / bet).toLocaleString('de-DE')}-Fache deines Einsatzes.` : 'Diesmal war nichts dabei.' })]
    ), button, this.hint));
    button.focus({ preventScroll: true });
  }
}
