import type { Rng } from './rng.ts';
import type { Save, SlotSave } from './save.ts';
import { SLOTS, slotDef } from './slots/index.ts';
import type { Build, SlotDef, SlotEvents, SlotLike, Upgrade } from './types.ts';

/** Money rules. Everything is in whole cents. */
export const MONEY = {
  /** Cash of a new game. */
  START: 500,
  /** Permanent win factor per goal reached. */
  TROPHY: 1.25,
  /** Passive income of a new game, in cents per second. Goals and upgrades add to it. */
  PASSIVE: 0.3,
  /** The passive income of so many hours is kept while the game is closed, plus one per level of the upgrade. */
  HOURS: 3,
  /** Shorter breaks than this many seconds are not worth a window. */
  AWAY: 60,
  /** A round this many times above average is a big or a mega win, if it pays at least BIG_FROM stakes. */
  BIG: 5, MEGA: 14, BIG_FROM: 6,
  HOLD_BIG: 1.1, HOLD_ROW: 0.35, HOLD_FULL: 0.8,
} as const;

/** 1 = big win, 2 = mega win */
export type Party = 0 | 1 | 2;

export interface GameEvents extends Omit<SlotEvents, 'round'> {
  round?(total: number, party: Party, free: boolean): void;
  /** Bought upgrades are now part of the slot. `grew`: it has more reels or rows and new symbols. */
  built?(titles: string[], grew: boolean): void;
  /** The goal of slot `index` was reached. The game stands still until resume(). */
  goal?(index: number): void;
}

/** open: can be bought. later: something is missing first. done: fully bought. */
export type OfferState = 'open' | 'later' | 'done';
/** `state` is always up to date: it changes from later to open as soon as enough was won. */
export interface Offer { up: Upgrade; level: number; max: number; cost: number; text: string; readonly state: OfferState; needs: string }

/** One slot of the lobby with everything the player did there. */
export interface Place {
  readonly index: number;
  readonly def: SlotDef;
  levels: Record<string, number>;
  /** Everything won here. The goal counts this, so stakes and purchases never set you back. */
  earned: number;
  won: boolean;
  /** Seconds played here, and how many it took to the goal. */
  time: number;
  goalTime: number;
  /** Chosen stake as index into B.stakes. */
  stake: number;
  /** Stake of the running round in cents. */
  bet: number;
  slot: SlotLike;
  /** Titles of upgrades that wait for the end of the round. */
  pending: string[];
  average: number;
  rounds: number;
}

/** The whole game without graphics: one cash box, three slots, passive income. */
export class Game {
  cash: number = MONEY.START;
  readonly places: Place[];
  /** Slot being played, null in the lobby. The others stand still. */
  current: number | null = null;
  /** A reached goal is being celebrated. */
  paused = false;
  /** Time up to which the passive income is paid, in milliseconds. 0: not started yet. */
  private paidUntil = 0;
  /** Passive income below one cent. */
  private drip = 0;
  private hold = 0;
  private readonly rng: Rng;
  private readonly fx: GameEvents;

  constructor(rng: Rng, fx: GameEvents = {}, save?: Save | null) {
    this.rng = rng;
    this.fx = fx;
    if (save) {
      this.cash = save.cash;
      this.paidUntil = save.at;
    }
    this.places = SLOTS.map((def, index) => this.makePlace(def, index, save?.slots[index]));
    if (save?.current != null && this.unlocked(save.current)) this.current = save.current;
  }

  private makePlace(def: SlotDef, index: number, s?: SlotSave): Place {
    const levels = { ...s?.levels }, build = def.build(levels);
    const p: Place = {
      index, def, levels, earned: s?.earned ?? 0, won: s?.won ?? false, time: s?.time ?? 0, goalTime: s?.goalTime ?? 0,
      stake: Math.min(s?.stake ?? 0, build.stakes.length - 1), bet: s?.bet ?? build.stakes[0]!, pending: [], average: 0, rounds: 0,
      slot: null as unknown as SlotLike,
    };
    const { fx } = this;
    p.slot = def.create(build, this.rng, {
      ...fx,
      bet: () => {
        const stake = this.stakeOf(p);
        if (this.cash < stake) return false;
        this.cash -= stake;
        p.bet = stake;
        return true;
      },
      payOut: (multiple) => {
        const amount = Math.max(1, Math.round(multiple * p.bet * this.bonus));
        this.cash += amount;
        p.earned += amount;
        return amount;
      },
      rows: (rows, full) => { if (p.slot.running) this.hold = full ? MONEY.HOLD_FULL : MONEY.HOLD_ROW; fx.rows?.(rows, full); },
      round: (total, free) => this.closeRound(p, total, free),
    });
    if (s?.free) p.slot.load(s.free);
    return p;
  }

  private closeRound(p: Place, total: number, free: boolean): void {
    const party: Party = p.rounds < 8 || total < p.bet * MONEY.BIG_FROM ? 0 : total >= p.average * MONEY.MEGA ? 2 : total >= p.average * MONEY.BIG ? 1 : 0;
    p.rounds++;
    // A plain mean at first, later a slow moving one.
    p.average += (total - p.average) / Math.min(p.rounds, 30);
    if (party) this.hold = MONEY.HOLD_BIG * party;
    this.fx.round?.(total, party, free);
  }

  // --- where we are ---

  get place(): Place | null { return this.current === null ? null : this.places[this.current]!; }
  /** The first slot is open, every other one needs the goal of the one before. */
  unlocked(index: number): boolean { return index === 0 || !!this.places[index - 1]?.won; }
  enter(index: number): boolean {
    if (!this.places[index] || !this.unlocked(index)) return false;
    this.current = index;
    this.hold = 0;
    this.places[index]!.slot.broke = false;
    return true;
  }
  leave(): void { this.current = null; }
  /** Goes on after a goal. */
  resume(): void { this.paused = false; }

  // --- money ---

  get goals(): number { return this.places.filter((p) => p.won).length; }
  /** Factor for every win in every slot. */
  get bonus(): number { return MONEY.TROPHY ** this.goals; }
  stakeOf(p: Place): number { return p.slot.B.stakes[Math.min(p.stake, p.slot.B.stakes.length - 1)]!; }
  /** One step up or down. Running free spins keep their stake. */
  changeStake(by: -1 | 1): boolean {
    const p = this.place, to = (p?.stake ?? 0) + by;
    if (!p || to < 0 || to >= p.slot.B.stakes.length) return false;
    p.stake = to;
    return true;
  }

  /** Cents per second. */
  get passive(): number { return this.places.reduce<number>((sum, p) => sum + p.slot.B.passive + (p.won ? p.def.reward : 0), MONEY.PASSIVE); }
  get passiveHours(): number { return this.places.reduce<number>((sum, p) => sum + (p.levels.side ?? 0), MONEY.HOURS); }

  /**
   * Pays the passive income up to `now` (milliseconds), at most the hours of passiveHours at a time.
   * If the clock was set back, nothing is paid and counting starts again from there.
   * Returns what was paid and for how many seconds.
   */
  settle(now: number): { cents: number; seconds: number; capped: boolean } {
    if (!this.paidUntil) this.paidUntil = now;
    const away = Math.max(0, (now - this.paidUntil) / 1000), limit = this.passiveHours * 3600, seconds = Math.min(away, limit);
    this.paidUntil = now;
    const exact = this.drip + seconds * this.passive, cents = Math.floor(exact + 1e-9);
    this.drip = Math.max(0, exact - cents);
    this.cash += cents;
    return { cents, seconds, capped: away > limit };
  }
  /** Seconds until the passive income pays for a spin. */
  get waiting(): number { return this.place ? Math.max(0, (this.stakeOf(this.place) - this.cash - this.drip) / this.passive) : 0; }

  // --- upgrades ---

  offers(p: Place): Offer[] {
    return p.def.upgrades.map((up) => {
      const level = p.levels[up.id] ?? 0, max = up.costs.length, done = level >= max;
      const [need, at] = up.needs ?? ['', 0], locked = !done && !!need && (p.levels[need] ?? 0) < at;
      const needed = locked ? p.def.upgrades.find((u) => u.id === need)! : null, from = done ? 0 : p.def.opens[up.id]?.[level] ?? 0;
      return {
        up, level, max, cost: done ? 0 : up.costs[level]!, text: up.text(done ? max : level + 1),
        get state(): OfferState { return done ? 'done' : locked || p.earned < from ? 'later' : 'open'; },
        needs: needed ? needed.title + (at > 1 ? ` Stufe ${at}` : '') : from ? `${(from / 100).toLocaleString('de-DE')}\u00a0€ Gewinn` : '',
      };
    });
  }

  /** Pays at once. The upgrade is built in as soon as the current round is over. */
  buy(id: string): boolean {
    const p = this.place, o = p && this.offers(p).find((x) => x.up.id === id);
    if (!p || !o || o.state !== 'open' || this.cash < o.cost) return false;
    this.cash -= o.cost;
    p.levels[id] = o.level + 1;
    p.pending.push(o.up.title);
    return true;
  }

  private install(p: Place): void {
    const old = p.slot.B.stakes.length, titles = p.pending;
    p.pending = [];
    const grew = p.slot.rebuild(p.def.build(p.levels) as Build);
    // Whoever buys a higher stake wants to play it.
    if (p.slot.B.stakes.length > old) p.stake = p.slot.B.stakes.length - 1;
    p.average = p.rounds = 0;
    this.hold = Math.max(this.hold, 0.6);
    this.fx.built?.(titles, grew);
  }

  // --- time ---

  tick(dt: number): void {
    const p = this.place;
    if (!p || this.paused) return;
    p.time += dt;
    if (this.hold > 0) { this.hold -= dt; return; }
    if (p.slot.resting) {
      if (p.pending.length) { this.install(p); return; }
      if (!p.won && p.earned >= p.def.goal) {
        p.won = true;
        p.goalTime = p.time;
        this.paused = true;
        this.fx.goal?.(p.index);
        return;
      }
    }
    p.slot.tick(dt);
  }

  toSave(): Save {
    return {
      v: 2, at: this.paidUntil, current: this.current,
      // A spin whose reels still turn is given back.
      cash: this.cash + this.places.reduce<number>((sum, p) => sum + (p.slot.turning && !p.slot.hot ? p.bet : 0), 0),
      slots: this.places.map((p) => ({ levels: { ...p.levels }, earned: p.earned, won: p.won, time: p.time, goalTime: p.goalTime, stake: p.stake, bet: p.bet, free: p.slot.toSave() })),
    };
  }
}

export { slotDef };
