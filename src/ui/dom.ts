import type { SlotDef } from '../core/index.ts';
import { skinOf } from '../view/skins/index.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Node[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}
export function setText(e: HTMLElement, text: string): void { if (e.textContent !== text) e.textContent = text; }

/** Gives an element and everything in it the colours of a slot. */
export function paint(e: HTMLElement, def: SlotDef): void {
  e.dataset.slot = def.id;
  const { tint, hot, line, back, panel } = skinOf(def).colors;
  for (const [name, value] of Object.entries({ tint, hot, back, panel, line: `rgb(${line})` })) e.style.setProperty('--' + name, value);
}
