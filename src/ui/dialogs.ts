import { C, MACHINES } from '../core/index.ts';
import type { Game } from '../core/index.ts';
import { clock } from '../view/format.ts';
import { $, legend, make } from './Panel.ts';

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
  d.querySelector<HTMLElement>('button.main')?.focus({ preventScroll: true });
}
export const dialogOpen = () => $<HTMLDialogElement>('dialog').open;

const p = (textContent: string) => make('p', { textContent });
const plus = `${Math.round((C.TROPHY - 1) * 100)}\u00a0%`;

export function intro(game: Game, start: () => void): void {
  open('Ein Automat, der wächst', [
    p('Der Automat dreht von allein. Ein Symbol zahlt, wenn es auf Walze 1, 2 und 3 liegt, egal in welcher Reihe.'),
    p('Mit der Kasse baust du ihn aus. An einer Gabelung nimmst du eins von zwei, das andere ist dann zu. Verlieren kannst du nichts.'),
  ], [{ text: `Los geht’s mit „${game.def.name}“`, kind: 'main', run: start }], true);
}

export function menu(game: Game, stored: boolean, restart: () => void): void {
  open('Menü', [
    p('Ein Symbol zahlt, wenn es ab Walze 1 auf mindestens drei Walzen in Folge liegt. Liegt es mehrfach, zahlt jeder Weg. Vier Walzen zählen dreifach, fünf noch viel mehr.'),
    legend(game),
    p(game.def.freeText),
    p(stored ? 'Dein Stand wird in diesem Browser gespeichert.' : 'Dieser Browser erlaubt kein Speichern. Wenn du die Seite schließt, ist der Stand weg.'),
  ], [
    { text: 'Weiterspielen', kind: 'main' },
    { text: 'Neu starten', kind: 'danger', run: () => open('Wirklich neu starten?', [p('Alles geht zurück auf Anfang: Automat, Ausbau, Kasse und Bonus.')], [
      { text: 'Nein, weiterspielen', kind: 'main' }, { text: 'Ja, alles löschen', kind: 'danger', run: restart }]) },
  ]);
}

export function goalReached(game: Game, go: () => void): void {
  const next = MACHINES[game.mi + 1], took = game.late ? `„${game.def.name}“ hattest du schon geknackt, jetzt ist der nächste Automat fertig.` : `„${game.def.name}“ geknackt in ${clock(game.time)}, auf Tempo ×1 gerechnet.`;
  if (next) {
    open(game.late ? 'Ein neuer Automat ist da!' : 'Geldziel geschafft!', [
      p(took),
      p(`Ab jetzt zahlt jeder Gewinn dauerhaft ${plus} mehr, und „${game.def.name}“ zahlt nebenher weiter in deine Kasse.`),
      p(`Der nächste Automat heißt „${next.name}“. Er fängt klein an, hat aber einen größeren Baum und eigene Freispiele: ${next.free}.`),
    ], [{ text: `Weiter zu „${next.name}“`, kind: 'main', run: go }], true);
  } else {
    const names = MACHINES.map((m) => `„${m.name}“`);
    open('Alle Automaten geknackt!', [
      p(took),
      p(`${names.slice(0, -1).join(', ')} und ${names.at(-1)}: Du hast sie alle. Das ist das Ende dieser Version.`),
      p(`Wenn du magst, dreh hier einfach weiter, mit ${plus} mehr auf jeden Gewinn.`),
    ], [{ text: 'Weiterdrehen', kind: 'main', run: go }], true);
  }
}
