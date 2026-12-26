import type { Game } from '../core/index.ts';
import { money, price } from '../view/format.ts';
import { skinOf } from '../view/skins/index.ts';
import { symbolIcon } from '../view/symbols.ts';
import { $, make, paint, setText } from './dom.ts';

/** Start page with one tile per slot. */
export class Lobby {
  private cash = make('b');
  private readonly enter: (index: number) => void;
  private readonly menu: () => void;
  constructor(enter: (index: number) => void, menu: () => void) { this.enter = enter; this.menu = menu; }

  show(game: Game): void {
    const menu = make('button', { type: 'button', textContent: 'Menü' });
    menu.addEventListener('click', this.menu);
    this.cash = make('b');
    const bonus = game.goals ? ` Alle Gewinne ×${game.bonus.toLocaleString('de-DE', { maximumFractionDigits: 2 })}.` : '';
    $('lobby').replaceChildren(
      make('header', {}, make('h1', { textContent: 'Walzwerk' }), menu),
      make('div', { className: 'cash' }, make('span', { textContent: 'Kasse' }), this.cash, make('p', { textContent: `Nebenher kommen ${money(game.passive * 3600)} pro Stunde dazu, auch wenn das Spiel zu ist, bis zu ${game.passiveHours} Stunden lang.${bonus}` })),
      make('div', { className: 'tiles' }, ...game.places.map((p) => {
        const { def, index } = p, open = game.unlocked(index), skin = skinOf(def), part = Math.min(1, p.earned / def.goal), stakes = p.slot.B.stakes;
        const fill = make('i');
        fill.style.transform = `scaleX(${p.won ? 1 : part})`;
        const tile = make('button', { type: 'button', className: `tile${open ? '' : ' locked'}`, disabled: !open },
          skin.tile ? make('img', { className: 'art', src: skin.tile, alt: '' }) : make('div', { className: 'art' }, ...(['c', 'e', 'd'] as const).map((id) => symbolIcon(skin, id, 74))),
          make('h2', { textContent: def.name }),
          make('p', { className: 'tag', textContent: def.tagline }),
          make('dl', {},
            make('dt', { textContent: 'Einsatz' }), make('dd', { textContent: stakes.length > 1 ? `${price(stakes[0]!)} bis ${price(stakes.at(-1)!)}` : price(stakes[0]!) }),
            make('dt', { textContent: 'Freispiele' }), make('dd', { textContent: def.freeName })),
          make('div', { className: 'bar' }, fill, make('span', { textContent: !open ? `Erst „${game.places[index - 1]!.def.name}“ schaffen` : p.won ? 'Geldziel geschafft' : `${price(Math.floor(p.earned / 100) * 100)} von ${price(def.goal)}` })),
          make('span', { className: 'play', textContent: !open ? 'Gesperrt' : p.slot.left || p.slot.running ? 'Freispiele warten' : p.time ? 'Weiterspielen' : 'Spielen' }));
        paint(tile, def);
        tile.addEventListener('click', () => this.enter(index));
        return tile;
      })),
      make('p', { className: 'foot', textContent: 'Spielgeld. Kein echtes Geld, keine Käufe.' }),
    );
    this.update(game);
  }
  update(game: Game): void { setText(this.cash, money(game.cash)); }
}
