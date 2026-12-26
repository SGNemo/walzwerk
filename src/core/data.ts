/** Numbers and content. The rules and machines 1 and 2 started out as in the prototype. */

export type PaySymbol = 'a' | 'b' | 'c' | 'd' | 'e';
/** wi = joker, sc = star, st = stone */
export type SymbolId = PaySymbol | 'wi' | 'sc' | 'st';
export type FeatureId = 'col4' | 'casc' | 'mult' | 'col5' | 'rage' | 'row4';
export type RigId = 'stone' | 'wild' | 'gold' | 'stack' | 'star' | 'pay' | 'turbo' | 'start' | 'five' | 'gild' | 'polish' | 'melt' | 'high' | 'crown' | 'sweep';
/** Trunk upgrades the prototype did not have. tower: the reels may grow one row further in free spins. */
export type ExtraId = 'free4' | 'tower';
/** Everything that can be bought in a tree. */
export type UpgradeId = FeatureId | ExtraId | RigId;
/** One stop of a tree: an upgrade on the trunk, or a fork where one of two rigs can be bought. */
export type Step = { id: FeatureId | ExtraId; cost: number } | { fork: readonly [RigId, RigId]; cost: number };
export type FreeModeId = 'keep' | 'sticky' | 'grow';

export interface SymbolLook { name: string; color: string; shape: number }
export type SymbolLooks = Record<PaySymbol, SymbolLook>;

export interface MachineDef {
  name: string;
  /** All amounts and costs of this machine are multiplied by this. */
  scale: number;
  free: string;
  freeSpins: number;
  mode: FreeModeId;
  /** First reel (from 0) on which jokers may stick. */
  stickyFrom: number;
  /** Money to earn on this machine, before scale. Spending does not set it back. */
  goal: number;
  /** Bottom to top. The next trunk upgrade needs the one before it; a fork opens with the trunk upgrade before it. Costs before scale. */
  tree: readonly Step[];
  /** Reels that receive a star when free spins are bought. */
  starReels: readonly number[];
  freeText: string;
  /** tint: main light, hot: light during free spins, back: page colour. Lists are r,g,b. look: how symbols are cut. */
  ui: { grid: string; pan: string; line: string; tint: string; hot: string; back: string; look: 'gem' | 'ember' | 'bloom' };
  sym: SymbolLooks;
}

/** Durations in seconds, plus the caps on cascades and multiplier. */
export const C = {
  GAP: 0.55, STOP_T: 0.45, CLEAR_T: 0.4, DROP_T: 0.3, RAGE_GAP: 0.2,
  MAX_STEP: 12, MAX_MULT: 20,
  /** Permanent win bonus per goal reached. */
  TROPHY: 1.25,
  /** Share of its last income that a finished machine keeps paying. A proposal, not confirmed yet. */
  SIDE_SHARE: 0.1,
  /** The last income is the average over this many seconds. */
  INCOME_WINDOW: 90,
  /** Growing reels: rows a free spin round starts with, rows it can reach, and the chance that a stone falls instead of a symbol once they have grown. */
  GROW_FROM: 4, GROW_TO: 7, RUBBLE: 0.18, RUBBLE_LESS: 0.15,
  /** Pause after every new row. */
  HOLD_GROW: 0.35, HOLD_FULL: 0.8,
  /** Pauses for the celebration of won and finished free spins and of big wins. */
  HOLD_FREE: 0.9, HOLD_SUM: 1.2, HOLD_BIG: 1.1,
  /** A spin (with its free spins) this many times above average is a big or a mega win. */
  BIG: 5, MEGA: 12,
  /** Below this value (before scale) nothing is called a big win. */
  BIG_FROM: 15,
} as const;

export const MAX_REELS = 5;
export const VAL: Record<PaySymbol, number> = { a: 1, b: 2, c: 4, d: 10, e: 30 };
export const PAY: readonly PaySymbol[] = ['a', 'b', 'c', 'd', 'e'];
/** Factor by number of reels in a row. */
export const TIER: Record<number, number> = { 3: 1, 4: 3, 5: 10 };

export const COMMON: Record<'wi' | 'sc' | 'st', { name: string; color: string }> = {
  wi: { name: 'Joker', color: '#ffffff' },
  sc: { name: 'Stern', color: '#ffd166' },
  st: { name: 'Stein', color: '#4d5876' },
};

export const MACHINES: readonly MachineDef[] = [
  {
    name: 'Juwelen', scale: 1, free: 'Raserei', freeSpins: 3, mode: 'keep', stickyFrom: 0, starReels: [1, 2, 3, 4],
    goal: 9500,
    tree: [
      { id: 'col4', cost: 35 },
      { fork: ['stack', 'stone'], cost: 60 },
      { id: 'casc', cost: 110 },
      { id: 'mult', cost: 220 },
      { fork: ['wild', 'pay'], cost: 360 },
      { id: 'col5', cost: 550 },
      { id: 'rage', cost: 1000 },
      { fork: ['start', 'five'], cost: 1450 },
      { id: 'row4', cost: 2100 },
    ],
    freeText: 'Drei Sterne geben drei Freispiele, in denen der Multiplikator nicht zurückfällt.',
    ui: { grid: '#0b1122', pan: '#0a0f1f', line: '42,53,87', tint: '77,226,255', hot: '206,92,255', back: '#070a14', look: 'gem' },
    sym: {
      a: { name: 'Blau', color: '#6fa8ff', shape: 3 },
      b: { name: 'Grün', color: '#7be38a', shape: 2 },
      c: { name: 'Lila', color: '#c79bff', shape: 0 },
      d: { name: 'Orange', color: '#ff8a4d', shape: 1 },
      e: { name: 'Gold', color: '#ffd35c', shape: 4 },
    },
  },
  {
    name: 'Glut', scale: 30, free: 'Klebe-Joker', freeSpins: 3, mode: 'sticky', stickyFrom: 2, starReels: [1, 2, 3, 4],
    goal: 60000,
    tree: [
      { id: 'col4', cost: 40 },
      { fork: ['turbo', 'polish'], cost: 60 },
      { id: 'casc', cost: 110 },
      { fork: ['stone', 'gild'], cost: 200 },
      { id: 'mult', cost: 300 },
      { id: 'col5', cost: 700 },
      { fork: ['wild', 'five'], cost: 1200 },
      { id: 'rage', cost: 2100 },
      { fork: ['pay', 'gold'], cost: 3000 },
      { id: 'free4', cost: 4300 },
      { fork: ['start', 'star'], cost: 6500 },
      { id: 'row4', cost: 9500 },
    ],
    freeText: 'Drei Sterne geben drei Freispiele. In jedem bleibt ein weiterer Joker auf Walze 3 bis 5 kleben.',
    ui: { grid: '#150d0e', pan: '#140c0d', line: '74,42,34', tint: '255,140,60', hot: '255,214,74', back: '#0f0705', look: 'ember' },
    sym: {
      a: { name: 'Asche', color: '#9aa6c4', shape: 3 },
      b: { name: 'Funke', color: '#ffb14d', shape: 2 },
      c: { name: 'Kohle', color: '#ff6a3c', shape: 0 },
      d: { name: 'Flamme', color: '#ff4d7d', shape: 1 },
      e: { name: 'Sonne', color: '#fff07a', shape: 4 },
    },
  },
  {
    name: 'Wildwuchs', scale: 10000, free: 'Wachsende Walzen', freeSpins: 3, mode: 'grow', stickyFrom: 0, starReels: [1, 2, 3, 4],
    goal: 100000,
    tree: [
      { id: 'col4', cost: 45 },
      { fork: ['stack', 'turbo'], cost: 75 },
      { id: 'casc', cost: 145 },
      { fork: ['gold', 'wild'], cost: 260 },
      { id: 'row4', cost: 400 },
      { id: 'mult', cost: 700 },
      { fork: ['stone', 'pay'], cost: 1250 },
      { id: 'col5', cost: 2100 },
      { fork: ['polish', 'five'], cost: 3700 },
      { id: 'rage', cost: 5700 },
      { fork: ['high', 'crown'], cost: 8200 },
      { id: 'free4', cost: 10800 },
      { fork: ['sweep', 'gild'], cost: 13500 },
      { id: 'tower', cost: 16500 },
    ],
    freeText: 'Drei Sterne geben drei Freispiele. Jeder Gewinn darin schiebt eine Reihe dazu, von vier bis auf sieben, ausgebaut bis auf acht. Oben fallen mehr Steine.',
    ui: { grid: '#08160f', pan: '#07130d', line: '34,78,54', tint: '104,240,130', hot: '255,104,170', back: '#04100a', look: 'bloom' },
    sym: {
      a: { name: 'Blatt', color: '#4fe08a', shape: 5 },
      b: { name: 'Tropfen', color: '#4db8ff', shape: 6 },
      c: { name: 'Beere', color: '#a77bff', shape: 7 },
      d: { name: 'Blüte', color: '#ff6bb0', shape: 8 },
      e: { name: 'Krone', color: '#ffc53d', shape: 9 },
    },
  },
];

/** Cost of the upgrades in the prototype, in FEATURES order. The game uses the costs in the trees above. */
export const COST: readonly number[] = [40, 110, 300, 800, 2200, 6000];

/** Reel strip every reel starts with. */
export const BASE: readonly SymbolId[] = ['a', 'a', 'a', 'a', 'b', 'b', 'b', 'c', 'c', 'd', 'e', 'st', 'st'];

export const FEATURES: readonly { id: FeatureId; title: string; text: string }[] = [
  { id: 'col4', title: 'Vierte Walze', text: 'Gewinne über vier Walzen zählen dreifach.' },
  { id: 'casc', title: 'Kaskaden', text: 'Gewinne platzen, neue Symbole fallen nach und können wieder gewinnen.' },
  { id: 'mult', title: 'Multiplikator', text: 'Jede Kaskade im selben Dreh erhöht den Multiplikator um eins.' },
  { id: 'col5', title: 'Fünfte Walze', text: 'Gewinne über fünf Walzen zählen zehnfach.' },
  { id: 'rage', title: 'Freispiele', text: '' }, // text comes from MachineDef.freeText
  { id: 'row4', title: 'Vierte Reihe', text: 'Mehr Symbole pro Walze, mehr Wege.' },
];

export const RIGS: readonly { id: RigId; title: (n: SymbolLooks) => string; text: (n: SymbolLooks) => string }[] = [
  { id: 'stone', title: () => 'Stein raus', text: () => 'Von zwei Walzen fliegt ein Stein.' },
  { id: 'wild', title: () => 'Joker rein', text: () => 'Ein Joker kommt auf Walze 2, 3 oder 4.' },
  { id: 'gold', title: (n) => 'Mehr ' + n.e.name, text: (n) => `Je einmal ${n.e.name} mehr auf den ersten drei Walzen.` },
  { id: 'stack', title: (n) => n.a.name + ' stapeln', text: (n) => `Je zweimal ${n.a.name} mehr auf den ersten drei Walzen. Trifft öfter.` },
  { id: 'star', title: () => 'Sterne dazu', text: () => 'Zwei Sterne mehr. Die Freispiele kommen öfter.' },
  { id: 'pay', title: () => 'Auszahlung hoch', text: () => 'Alle Gewinne zählen ein Viertel mehr.' },
  // New, not in the prototype.
  { id: 'turbo', title: () => 'Turbo', text: () => 'Zwischen zwei Drehs vergeht kaum noch Zeit.' },
  { id: 'start', title: () => 'Heißer Start', text: () => 'Der Multiplikator beginnt bei zwei statt eins.' },
  { id: 'five', title: () => 'Volle Breite', text: () => 'Fünf Walzen zählen fünfzehnfach statt zehnfach.' },
  { id: 'gild', title: (n) => n.e.name + ' veredeln', text: (n) => `${n.e.name} zählt doppelt.` },
  { id: 'polish', title: (n) => n.a.name + ' veredeln', text: (n) => `${n.a.name} zählt doppelt.` },
  { id: 'high', title: () => 'Hoher Sockel', text: () => 'Freispiele beginnen eine Reihe höher.' },
  { id: 'crown', title: () => 'Gipfelspiel', text: () => 'Erreichen die Walzen volle Höhe, gibt es ein Freispiel dazu.' },
  { id: 'sweep', title: () => 'Freie Bahn', text: () => 'In gewachsenen Walzen fallen weniger Steine.' },
  { id: 'melt', title: (n) => n.a.name + ' raus', text: (n) => `Von jeder Walze fliegt einmal ${n.a.name}.` },
];

export function machineDef(index: number): MachineDef {
  const def = MACHINES[index];
  if (!def) throw new RangeError(`Unknown machine ${index}`);
  return def;
}
