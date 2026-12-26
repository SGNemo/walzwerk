import { describe, expect, it } from 'vitest';
import { Game, MONEY, parseSave, rng32, SLOTS } from '../src/core/index.ts';
import type { GameEvents, Place } from '../src/core/index.ts';
import { money, price, span } from '../src/view/format.ts';

const T0 = 1.7e12;
function game(seed = 1, fx?: GameEvents): Game & { place: Place } {
  const g = new Game(rng32(seed), fx);
  g.settle(T0);
  g.enter(0);
  return g as Game & { place: Place };
}
const run = (g: Game, seconds: number) => { for (let t = 0; t < seconds; t += 0.05) g.tick(0.05); };
const until = (g: Game, ok: () => boolean) => { for (let i = 0; i < 2e5; i++) { if (ok()) return; g.tick(0.05); } throw new Error('Nie eingetreten'); };
/** Enough winnings that every upgrade can be bought, and still short of the goal. */
const openAll = (g: Game & { place: Place }) => { g.place.earned = Math.max(...Object.values(g.place.def.opens).flat()); };
const again = (g: Game) => new Game(rng32(9), {}, parseSave(JSON.stringify(g.toSave())));

describe('Einsatz', () => {
  it('geht bei jedem Dreh ab, Gewinne kommen dazu, alles in ganzen Cent', () => {
    let spins = 0, won = 0;
    const g = game(2, { spin: (free) => { if (!free) spins++; }, win: (_w, amount) => { won += amount; expect(Number.isInteger(amount)).toBe(true); } });
    g.cash = 100000;
    run(g, 300);
    expect(spins).toBeGreaterThan(100);
    expect(g.cash).toBe(100000 - spins * 10 + won);
    expect(g.place.earned).toBe(won);
  });
  it('Freispiele kosten nichts und behalten ihren Einsatz', () => {
    const bets: number[] = [];
    const g = game(3, { spin: (free) => { if (free) bets.push(g.place.bet); } });
    g.cash = 1e7;
    openAll(g);
    for (const id of ['reel', 'free', 'stake']) expect(g.buy(id)).toBe(true);
    until(g, () => g.place.slot.phase === 'offer');
    const { cash, place } = g, { earned, bet } = place;
    expect(bet).toBe(15);
    g.changeStake(-1);
    until(g, () => place.slot.phase === 'summary');
    expect(g.cash - cash).toBe(place.earned - earned);
    expect(new Set(bets)).toEqual(new Set([15]));
  });
  it('ohne Geld pausiert Auto und läuft weiter, sobald es reicht', () => {
    const g = game();
    g.cash = 4;
    run(g, 5);
    expect([g.place.slot.broke, g.cash]).toEqual([true, 4]);
    const wait = g.waiting;
    expect(wait).toBeCloseTo(20, 0);
    g.settle(T0 + (wait + 1) * 1000);
    until(g, () => g.place.slot.phase === 'stop');
    expect(g.place.slot.broke).toBe(false);
  });
});

describe('Nebenverdienst', () => {
  it('zahlt nach Zeit, höchstens die Obergrenze, und zählt nicht fürs Geldziel', () => {
    const g = game();
    expect(g.settle(T0 + 100_000).cents).toBe(30);
    const back = g.settle(T0 + 100_000 + 48 * 3600_000);
    expect(back).toMatchObject({ capped: true, seconds: MONEY.HOURS * 3600, cents: MONEY.HOURS * 3600 * MONEY.PASSIVE });
    expect(g.place.earned).toBe(0);
  });
  it('verliert in kleinen Schritten nichts', () => {
    const g = game();
    let sum = 0;
    for (let i = 1; i <= 6000; i++) sum += g.settle(T0 + i * 16).cents;
    expect(sum).toBeGreaterThanOrEqual(28);
    expect(sum).toBeLessThanOrEqual(29);
  });
  it('übersteht eine zurückgestellte Uhr', () => {
    const g = game(), { cash } = g;
    expect(g.settle(T0 - 1e9).cents).toBe(0);
    expect(g.cash).toBe(cash);
    expect(g.settle(T0 - 1e9 + 100_000).cents).toBe(30);
  });
  it('läuft über das Speichern hinweg', () => {
    const h = again(game());
    expect(h.settle(T0 + 3600_000).cents).toBe(1080);
  });
  it('wächst mit Zielen und Upgrades', () => {
    const g = game(), before = g.passive;
    g.places[0]!.won = true;
    expect(g.passive).toBe(before + SLOTS[0]!.reward);
    g.cash = 1e6;
    openAll(g);
    g.buy('side');
    run(g, 10);
    expect(g.passive).toBeGreaterThan(before + SLOTS[0]!.reward);
    expect(g.passiveHours).toBe(MONEY.HOURS + 1);
  });
});

describe('Upgrades', () => {
  it('kosten sofort und werden erst nach der Runde eingebaut', () => {
    const g = game();
    until(g, () => g.place.slot.phase === 'stop');
    g.cash = 1000;
    openAll(g);
    expect(g.buy('reel')).toBe(true);
    expect(g.cash).toBe(1000 - g.place.def.upgrades.find((u) => u.id === 'reel')!.costs[0]!);
    g.tick(0.05);
    expect(g.place.slot.B.cols).toBe(3);
    run(g, 6);
    expect([g.place.slot.B.cols, g.place.slot.grid.length]).toEqual([4, 4]);
  });
  it('gibt es nicht auf Pump und nicht vor ihrer Voraussetzung', () => {
    const g = game();
    g.cash = 49;
    expect(g.buy('lines')).toBe(false);
    g.cash = 1e6;
    openAll(g);
    expect(g.buy('more')).toBe(false);
    expect(g.cash).toBe(1e6);
  });
  it('gehen am Anfang nacheinander auf, je nach Gewinn in diesem Slot', () => {
    const g = game();
    g.places.forEach((p) => { p.won = true; });
    for (const p of g.places) {
      g.enter(p.index);
      g.cash = 1e9;
      const open = () => g.offers(p).filter((o) => o.state === 'open').map((o) => o.up.id);
      expect(open()).toHaveLength(1);
      const offers = g.offers(p), next = offers.filter((o) => p.def.opens[o.up.id]?.[0]).sort((a, b) => p.def.opens[a.up.id]![0]! - p.def.opens[b.up.id]![0]!)[0]!;
      p.earned = p.def.opens[next.up.id]![0]! - 1;
      expect([next.state, g.buy(next.up.id)]).toEqual(['later', false]);
      expect(next.needs).toMatch(/€ Gewinn$/);
      p.earned++;
      // The view keeps its offers, so an old one has to notice.
      expect([next.state, g.buy(next.up.id)]).toEqual(['open', true]);
    }
  });
  it('sind weit vor dem Geldziel alle offen', () => {
    for (const def of SLOTS) for (const [id, from] of Object.entries(def.opens)) {
      const up = def.upgrades.find((u) => u.id === id)!;
      expect(from.length).toBeLessThanOrEqual(up.costs.length);
      expect(Math.max(...from)).toBeLessThan(def.goal / 8);
    }
  });
  it('sind alle zugleich kaufbar, ohne Gabelung', () => {
    const g = game();
    g.cash = 1e9;
    openAll(g);
    for (let i = 0; i < 50; i++) for (const o of g.offers(g.place)) if (o.state === 'open') g.buy(o.up.id);
    expect(g.offers(g.place).every((o) => o.state === 'done')).toBe(true);
  });
});

describe('Geldziel', () => {
  const won = () => { const g = game(); g.place.earned = g.place.def.goal; until(g, () => g.paused); return g; };
  it('öffnet den nächsten Slot, gibt den Bonus und lässt den alten, wie er war', () => {
    const g = game();
    expect(g.enter(1)).toBe(false);
    g.cash = 5000;
    g.buy('lines');
    g.place.earned = g.place.def.goal;
    until(g, () => g.paused);
    expect(g.bonus).toBe(1.25);
    g.resume();
    const { cash } = g;
    expect(g.enter(1)).toBe(true);
    expect(g.cash).toBe(cash);
    expect(g.enter(2)).toBe(false);
    g.enter(0);
    expect(g.place.levels).toEqual({ lines: 1 });
  });
  it('steht still, bis es weitergeht, und kommt nur einmal', () => {
    const g = won(), { time } = g.place;
    run(g, 5);
    expect(g.place.time).toBe(time);
    g.resume();
    run(g, 20);
    expect(g.paused).toBe(false);
  });
  it('geht beim Neuladen mitten in der Feier nicht verloren', () => {
    const h = again(won());
    expect([h.paused, h.unlocked(1)]).toEqual([false, true]);
  });
});

describe('Speichern', () => {
  it('stellt alles wieder her', () => {
    const g = game(4);
    g.cash = 1e6;
    openAll(g);
    g.buy('lines'); g.buy('stake');
    run(g, 60);
    g.leave();
    const h = again(g);
    expect(h.toSave()).toEqual(g.toSave());
  });
  it('gibt einen Dreh zurück, dessen Walzen noch laufen', () => {
    const g = game();
    const { cash } = g;
    until(g, () => g.place.slot.phase === 'stop');
    expect([g.cash, g.toSave().cash]).toEqual([cash - 10, cash]);
  });
  it('merkt sich Freispiele jedes Slots, wartend und mittendrin', () => {
    for (const index of [0, 1, 2]) {
      const g = game(5);
      g.places.forEach((p) => { p.won = true; });
      g.enter(index);
      g.cash = 1e9;
      openAll(g);
      for (let i = 0; i < 9; i++) for (const o of g.offers(g.place)) if (['reel', 'field', 'free', 'stars', 'row'].includes(o.up.id)) g.buy(o.up.id);
      until(g, () => g.place.slot.phase === 'offer');
      const waiting = again(g).places[index]!.slot;
      expect([waiting.phase, waiting.left]).toEqual(['offer', g.place.slot.left]);
      until(g, () => g.place.slot.played >= 3 && g.place.slot.phase === 'idle');
      const a = g.place.slot, b = again(g).places[index]!.slot;
      expect([b.left, b.played, b.freeSum, b.rows, b.running]).toEqual([a.left, a.played, a.freeSum, a.rows, true]);
      expect(b.toSave()).toEqual(a.toSave());
    }
  });
  it('fängt bei alten oder kaputten Ständen neu an', () => {
    const good = game().toSave(), slots = (x: object) => [{ ...good.slots[0], ...x }, ...good.slots.slice(1)];
    expect(parseSave(JSON.stringify(good))).not.toBeNull();
    for (const bad of [null, '', '{', '{"v":1,"mi":0}', { ...good, cash: -1 }, { ...good, cash: 1.5 }, { ...good, current: 7 }, { ...good, slots: 3 },
      { ...good, slots: slots({ levels: { lines: 9 } }) }, { ...good, slots: slots({ levels: { more: 1 } }) }, { ...good, slots: slots({ levels: { quatsch: 1 } }) }, { ...good, slots: slots({ free: { left: 500 } }) }]) {
      expect(parseSave(typeof bad === 'string' || bad === null ? bad : JSON.stringify(bad)), JSON.stringify(bad)).toBeNull();
    }
  });
  it('übersteht Unsinn in den Freispielen', () => {
    const s = game().toSave();
    for (const extra of [null, 'x', [{ c: 99, r: -1 }, null], { a: 1 }]) {
      s.slots.forEach((x) => { x.levels = {}; x.free = { left: 2, played: 1, sum: 5, running: true, extra }; });
      const g = new Game(rng32(1), {}, parseSave(JSON.stringify(s)));
      g.enter(0);
      run(g, 30);
    }
  });
});

it('Beträge sehen aus wie Euro', () => {
  expect([money(123450), money(5), price(120000), price(150), span(3 * 3600), span(61 * 60)].map((x) => x.replaceAll('\u00a0', ' '))).toEqual(['1.234,50 €', '0,05 €', '1.200 €', '1,50 €', '3 Stunden', '1 Stunde und 1 Minute']);
});
