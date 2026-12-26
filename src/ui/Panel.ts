import { COMMON, PAY } from '../core/index.ts';
import type { Game, SymbolId, TreeNode, UpgradeId } from '../core/index.ts';
import { money } from '../view/format.ts';
import { lookOf, symbolIcon } from '../view/symbols.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Node[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

/** Symbols that an upgrade is about. */
const ICON: Partial<Record<UpgradeId, SymbolId>> = { stack: 'a', polish: 'a', melt: 'a', gold: 'e', gild: 'e', wild: 'wi', star: 'sc', stone: 'st', rage: 'sc', free4: 'sc' };

interface NodeView { button: HTMLButtonElement; price: HTMLElement; bar: HTMLElement; key: string }

/** Heading, goal and upgrade tree as normal page elements around the canvas. */
export class Panel {
  /** A node can be paid for the first time. */
  onReady: () => void = () => {};
  private game: Game;
  private readonly buy: (id: UpgradeId) => void;
  private views = new Map<UpgradeId, NodeView>();
  private steps: HTMLElement[] = [];
  private focus = -1;
  private touched = 0;

  constructor(game: Game, buy: (id: UpgradeId) => void) {
    this.game = game;
    this.buy = buy;
    for (const e of ['pointerdown', 'wheel']) $('tree').addEventListener(e, () => { this.touched = performance.now(); }, { passive: true });
    this.setGame(game);
  }

  setGame(game: Game): void {
    this.game = game;
    const { ui, name } = game.def, root = document.documentElement.style, tree = $('tree');
    root.setProperty('--tint', ui.tint);
    root.setProperty('--hot', ui.hot);
    root.setProperty('--back', ui.back);
    root.setProperty('--panel', ui.pan);
    root.setProperty('--line', `rgb(${ui.line})`);
    $('name').textContent = name;
    $('bonus').textContent = game.trophies ? `Gewinne ×${(game.M.unit / game.def.scale).toLocaleString('de-DE', { maximumFractionDigits: 2 })}` : '';
    this.views.clear();
    this.steps = game.tree.map((step) => make('div', { className: 'step' + (step.fork ? ' fork' : '') }, ...step.nodes.map((n) => this.node(n))));
    tree.replaceChildren(...this.steps);
    this.focus = -1;
    this.touched = -1e9;
    this.update();
  }

  private node(n: TreeNode): HTMLButtonElement {
    const price = make('span', { className: 'price' }), bar = make('i');
    const button = make('button', { type: 'button', className: 'node' }, make('b', { textContent: n.title }));
    button.dataset.id = n.id;
    const icon = ICON[n.id];
    if (icon) button.append(symbolIcon(this.game.def, icon, 24, this.game.M.val[icon as 'a']));
    button.append(make('p', { textContent: n.text }), price, bar);
    button.addEventListener('click', () => this.buy(n.id));
    this.views.set(n.id, { button, price, bar, key: '' });
    return button;
  }

  /** Cheap enough to run every frame: touches the page only where something changed. */
  update(): void {
    const { game } = this;
    const part = game.endless ? 1 : Math.min(1, game.earned / game.goal);
    $('goalFill').style.transform = `scaleX(${part.toFixed(4)})`;
    const goal = game.endless ? 'Geldziel geschafft' : `Geldziel ${money(Math.min(game.earned, game.goal))} von ${money(game.goal)}`;
    if ($('goalText').textContent !== goal) $('goalText').textContent = goal;

    let next = -1, chime = false;
    game.tree.forEach((step, i) => {
      if (next < 0 && step.nodes.some((n) => n.state === 'open')) next = i;
      this.steps[i]!.classList.toggle('reached', step.nodes.some((n) => n.state === 'taken'));
      for (const n of step.nodes) {
        const v = this.views.get(n.id)!, ready = n.state === 'open' && game.coins >= n.cost;
        const k = n.state === 'open' ? Math.floor(Math.min(1, game.coins / n.cost) * 200) / 200 : 0;
        const key = n.state + ready + k;
        if (key === v.key) continue;
        if (ready && !v.button.classList.contains('ready')) chime = true;
        v.key = key;
        v.button.className = `node ${n.state}${ready ? ' ready' : ''}`;
        v.button.setAttribute('aria-disabled', String(!ready));
        v.bar.style.setProperty('--k', String(k));
        v.price.textContent = n.state === 'taken' ? 'Eingebaut' : n.state === 'shut' ? 'Gesperrt' : money(n.cost);
      }
    });
    if (chime) this.onReady();
    if (next !== this.focus && performance.now() - this.touched > 1200) {
      this.focus = next;
      const e = this.steps[Math.max(0, next < 0 ? this.steps.length - 1 : next)]!, tree = $('tree');
      // Keeps the last purchase in sight as well.
      tree.scrollTo({ left: e.offsetLeft - tree.offsetLeft - 46, top: e.offsetTop - tree.offsetTop - 70, behavior: 'smooth' });
    }
  }
}

export function legend(game: Game): HTMLElement {
  const text = (id: SymbolId) => (id === 'wi' ? 'zählt als jedes Symbol' : id === 'sc' ? 'drei geben Freispiele' : id === 'st' ? 'tut nichts' : `Wert ${game.M.val[id as 'a']}`);
  return make('ul', { className: 'legend' }, ...([...PAY, ...Object.keys(COMMON)] as SymbolId[]).map((id) =>
    make('li', {}, symbolIcon(game.def, id, 32, game.M.val[id as 'a']), make('b', { textContent: lookOf(game.def, id).name }), make('span', { textContent: text(id) }))));
}
