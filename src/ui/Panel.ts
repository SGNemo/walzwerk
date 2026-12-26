import type { Game, Offer, Place } from '../core/index.ts';
import { money, price } from '../view/format.ts';
import { skinOf } from '../view/skins/index.ts';
import { symbolIcon } from '../view/symbols.ts';
import { $, make, paint, setText } from './dom.ts';

/** A card glows only if this many spins are left after buying. */
const RESERVE = 5;

interface Card { button: HTMLButtonElement; level: HTMLElement; text: HTMLElement; price: HTMLElement; key: string }

/** Heading, goal and upgrades of the current slot as normal page elements around the canvas. */
export class Panel {
  /** An upgrade can be paid for the first time. */
  onReady: () => void = () => {};
  private readonly buy: (id: string) => void;
  private readonly cards = new Map<string, Card>();
  private game: Game;
  private place: Place;
  private offers: Offer[] = [];
  private bought = '';
  private touched = 0;
  private shownCash = 0;

  constructor(game: Game, buy: (id: string) => void) {
    this.game = game;
    this.place = game.places[0]!;
    this.buy = buy;
    for (const e of ['pointerdown', 'wheel']) $('shop').addEventListener(e, () => { this.touched = performance.now(); }, { passive: true });
  }

  setGame(game: Game): void {
    this.game = game;
    this.place = game.places[game.current ?? 0]!;
    paint(document.documentElement, this.place.def);
    $('name').textContent = this.place.def.name;
    this.cards.clear();
    this.bought = '-';
    this.offers = game.offers(this.place);
    $('shop').replaceChildren(...this.offers.map((o) => this.card(o)));
    $('shop').scrollTo(0, 0);
    this.touched = 0;
    this.shownCash = game.cash;
    this.update(0);
  }

  private card({ up }: Offer): HTMLButtonElement {
    const level = make('span', { className: 'level' }), text = make('p'), cost = make('span', { className: 'price' });
    const button = make('button', { type: 'button', className: 'card' }, make('b', { textContent: up.title }), level, text, cost);
    button.dataset.id = up.id;
    if (up.icon) cost.before(symbolIcon(skinOf(this.place.def), up.icon, 22));
    button.addEventListener('click', () => this.buy(up.id));
    this.cards.set(up.id, { button, level, text, price: cost, key: '' });
    return button;
  }

  /** Cheap enough to run every frame: touches the page only where something changed. */
  update(dt: number): void {
    const { game, place } = this, off = game.cash - this.shownCash;
    // Counts up, but takes money away at once.
    this.shownCash = off < 1 ? game.cash : this.shownCash + off * Math.min(1, dt * 6);
    const cash = $('cash').children;
    const text = this.shownCash >= 1e5 ? price(Math.floor(this.shownCash / 100) * 100) : money(this.shownCash);
    setText(cash[1] as HTMLElement, text);
    $('cash').classList.toggle('long', text.length > 8);
    setText(cash[2] as HTMLElement, `+${money(game.passive * 3600)} pro Stunde`);
    const part = place.won ? 1 : Math.min(1, place.earned / place.def.goal);
    $('goalFill').style.transform = `scaleX(${part.toFixed(4)})`;
    setText($('goalText'), place.won ? 'Geldziel geschafft' : `Gewonnen: ${price(Math.floor(place.earned / 100) * 100)} von ${price(place.def.goal)}`);
    setText($('bonus'), game.goals ? `Gewinne ×${game.bonus.toLocaleString('de-DE', { maximumFractionDigits: 2 })}` : '');

    const { stakes } = place.slot.B, stake = game.stakeOf(place);
    setText($('stakeText'), price(place.slot.running ? place.bet : stake));
    $('stake').classList.toggle('single', stakes.length < 2);
    $<HTMLButtonElement>('less').disabled = place.stake <= 0;
    $<HTMLButtonElement>('more').disabled = place.stake >= stakes.length - 1;

    const bought = JSON.stringify(place.levels);
    if (bought !== this.bought) { this.bought = bought; this.offers = game.offers(place); }
    let chime = false, first: HTMLElement | null = null, seen = false;
    const shop = $('shop'), view = shop.getBoundingClientRect();
    for (const o of this.offers) {
      const v = this.cards.get(o.up.id)!, can = o.state === 'open' && game.cash >= o.cost, ready = can && game.cash >= o.cost + RESERVE * stakes[0]!;
      const key = o.state + o.level + can + ready;
      if (key !== v.key) {
        if (ready && !v.button.classList.contains('ready') && v.key) chime = true;
        v.key = key;
        v.button.className = `card ${o.state}${ready ? ' ready' : can ? ' can' : ''}`;
        v.button.setAttribute('aria-disabled', String(!can));
        v.level.textContent = o.max > 1 ? `${o.level}/${o.max}` : '';
        v.text.textContent = o.state === 'done' ? '' : o.text;
        v.price.textContent = o.state === 'done' ? 'Voll ausgebaut' : o.state === 'later' ? `Erst: ${o.needs}` : price(o.cost);
      }
      if (ready) first ??= v.button;
    }
    if (chime) this.onReady();
    // Brings something that can be bought into sight, unless the player looks around.
    if (first && performance.now() - this.touched > 4000) {
      for (const { button } of this.cards.values()) {
        if (!button.classList.contains('ready')) continue;
        const b = button.getBoundingClientRect();
        if (b.left >= view.left - 4 && b.right <= view.right + 4 && b.top >= view.top - 4 && b.bottom <= view.bottom + 4) seen = true;
      }
      if (!seen) {
        shop.scrollTo({ left: first.offsetLeft - shop.offsetLeft - 14, top: first.offsetTop - shop.offsetTop - 14, behavior: 'smooth' });
        this.touched = performance.now() - 3000;
      }
    }
  }
}
