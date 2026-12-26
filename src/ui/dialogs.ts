import { MONEY } from '../core/index.ts';
import type { Game, Place, SymbolId } from '../core/index.ts';
import { clock, money, price, span } from '../view/format.ts';
import { skinOf } from '../view/skins/index.ts';
import { SYMBOLS, symbolIcon } from '../view/symbols.ts';
import type { Settings } from '../store.ts';
import { $, make } from './dom.ts';

interface Choice { text: string; kind?: 'main' | 'danger'; run?: () => void }

/** Opens the one dialog of the page. `fixed`: Escape does not close it. */
function open(title: string, body: Node[], choices: Choice[], fixed = false): void {
  const d = $<HTMLDialogElement>('dialog');
  d.replaceChildren(make('h2', { textContent: title }), ...body, make('div', { className: 'row' }, ...choices.map((c) => {
    const b = make('button', { type: 'button', textContent: c.text, className: c.kind ?? '' });
    b.addEventListener('click', () => { d.close(); c.run?.(); });
    return b;
  })));
  d.oncancel = (e) => { if (fixed) e.preventDefault(); };
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  d.querySelector<HTMLElement>('button.main')?.focus({ preventScroll: true });
}
export const dialogOpen = () => $<HTMLDialogElement>('dialog').open;

const p = (textContent: string) => make('p', { textContent });
const plus = `${Math.round((MONEY.TROPHY - 1) * 100)}\u00a0%`;

/** `outdated`: there was a stored game of an older version. */
export function intro(game: Game, outdated: boolean, start: () => void): void {
  open('Willkommen im Walzwerk', [
    ...(outdated ? [p('Das Spiel wurde groß umgebaut. Dein alter Stand passt nicht mehr dazu, deshalb geht es neu los.')] : []),
    p(`Du hast ${price(game.cash)} Spielgeld und einen kleinen Slot. Jeder Dreh kostet Einsatz, im Schnitt kommt etwas mehr zurück, und mit Upgrades viel mehr.`),
    p('Hast du genug gewonnen, öffnet der nächste Slot. Ist die Kasse leer, warte kurz: Nebenher kommt immer etwas dazu, auch wenn das Spiel zu ist.'),
  ], [{ text: 'Los geht’s', kind: 'main', run: start }], true);
}

function slider(name: string, value: number, change: (x: number) => void): HTMLElement {
  const input = make('input', { type: 'range', min: '0', max: '100', value: String(Math.round(value * 100)) });
  input.addEventListener('input', () => change(Number(input.value) / 100));
  return make('label', { className: 'slider' }, make('span', { textContent: name }), input);
}
function legend({ def }: Place): HTMLElement {
  const text = (id: SymbolId) => (id === 'wi' ? 'ersetzt andere' : id === 'sc' ? 'drei geben Freispiele' : id === 'st' ? 'zahlt nichts' : id === 'a' ? 'zahlt am wenigsten' : id === 'e' ? 'zahlt am meisten' : '');
  return make('ul', { className: 'legend' }, ...SYMBOLS.map((id) => make('li', {}, symbolIcon(skinOf(def), id, 32), make('b', { textContent: def.symbols[id] }), make('span', { textContent: text(id) }))));
}

export function menu(game: Game, o: { stored: boolean; settings: Settings; toggleSound: () => void; setVolume: (kind: 'music' | 'fx', to: number) => void; restart: () => void }): void {
  const { place } = game;
  open(place ? place.def.name : 'Menü', [
    ...(place ? [p(place.def.rules), legend(place), p(`Freispiele „${place.def.freeName}“: ${place.def.freeText} Drei Sterne mitten im Freispiel geben zwei dazu.`)] : [p('Drei Slots, eine Kasse. Das Geldziel eines Slots öffnet den nächsten und gibt dauerhaft ' + plus + ' mehr auf alle Gewinne.')]),
    slider('Musik', o.settings.music, (x) => o.setVolume('music', x)), slider('Effekte', o.settings.fx, (x) => o.setVolume('fx', x)),
    p(o.stored ? 'Dein Stand wird in diesem Browser gespeichert.' : 'Dieser Browser erlaubt kein Speichern. Wenn du die Seite schließt, ist der Stand weg.'),
  ], [
    { text: 'Weiterspielen', kind: 'main' },
    { text: o.settings.sound ? 'Ton aus' : 'Ton an', run: o.toggleSound },
    { text: 'Neu starten', kind: 'danger', run: () => open('Wirklich neu starten?', [p('Alles geht zurück auf Anfang: Kasse, Ausbau, freie Slots und Bonus.')], [
      { text: 'Nein, weiterspielen', kind: 'main' }, { text: 'Ja, alles löschen', kind: 'danger', run: o.restart }]) },
  ]);
}

export function welcomeBack(game: Game, { cents, seconds, capped }: { cents: number; seconds: number; capped: boolean }): void {
  open('Willkommen zurück!', [
    make('p', { className: 'gain', textContent: '+' + money(cents) }),
    p(capped ? `Deine Kasse hat ${span(seconds)} lang nebenher verdient, mehr passt nicht auf einmal hinein.` : `So viel kam nebenher dazu, während du ${span(seconds)} weg warst.`),
    ...(capped && game.passiveHours < 9 ? [p('Das Upgrade „Nebenverdienst“ bringt mehr pro Stunde und eine Stunde mehr Platz.')] : []),
  ], [{ text: 'Weiter', kind: 'main' }]);
}

export function goalReached(game: Game, place: Place, choose: (next: boolean) => void): void {
  const next = game.places[place.index + 1];
  const body = [
    p(`Du hast in „${place.def.name}“ ${price(place.def.goal)} gewonnen, in ${clock(place.goalTime)}.`),
    p(`Ab jetzt zahlt jeder Gewinn in jedem Slot dauerhaft ${plus} mehr, und nebenher kommen ${money(place.def.reward * 3600)} pro Stunde dazu.`),
  ];
  if (next) {
    open('Geldziel geschafft!', [...body, p(`Neu in der Lobby: „${next.def.name}“. ${next.def.tagline}, Einsatz ab ${price(next.slot.B.stakes[0]!)}. „${place.def.name}“ bleibt offen und behält seinen Ausbau.`)],
      [{ text: `Zu „${next.def.name}“`, kind: 'main', run: () => choose(true) }, { text: 'Noch hierbleiben', run: () => choose(false) }], true);
  } else {
    open('Alle Slots geschafft!', [...body, p('Das ist das Ende dieser Version. Alle drei Slots bleiben offen, dreh einfach weiter, wenn du magst.')],
      [{ text: 'Weiterdrehen', kind: 'main', run: () => choose(false) }], true);
  }
}
