import { FEATURES, machineDef, RIGS } from './data.ts';
import type { Step, UpgradeId } from './data.ts';

/** open: can be bought. later: something before it is missing. taken: bought. shut: the other side of the fork was bought. */
export type NodeState = 'open' | 'later' | 'taken' | 'shut';
export interface TreeNode { id: UpgradeId; title: string; text: string; cost: number; state: NodeState }
/** One node for a trunk upgrade, two for a fork. */
export interface TreeStep { fork: boolean; nodes: TreeNode[] }

export const idsOf = (step: Step): readonly UpgradeId[] => ('fork' in step ? step.fork : [step.id]);

/** Title and text of an upgrade in the words of this machine. */
export function describe(mi: number, id: UpgradeId): { title: string; text: string } {
  const def = machineDef(mi);
  if (id === 'free4') return { title: 'Viertes Freispiel', text: 'Drei Sterne geben vier statt drei Freispiele.' };
  if (id === 'tower') return { title: 'Achte Reihe', text: 'In Freispielen wachsen die Walzen bis auf acht statt sieben Reihen.' };
  const rig = RIGS.find((r) => r.id === id);
  if (rig) return { title: rig.title(def.sym), text: rig.text(def.sym) };
  const f = FEATURES.find((x) => x.id === id);
  if (!f) throw new RangeError(`Unknown upgrade ${id}`);
  return { title: f.title, text: id === 'rage' ? def.freeText : f.text };
}

/** The tree of a machine as the player sees it, given what was bought. */
export function treeOf(mi: number, bought: readonly UpgradeId[]): TreeStep[] {
  const def = machineDef(mi);
  let reached = true; // every trunk upgrade so far is bought
  return def.tree.map((step) => {
    const ids = idsOf(step), fork = 'fork' in step;
    const done = ids.some((id) => bought.includes(id));
    const nodes = ids.map((id): TreeNode => ({
      id, ...describe(mi, id), cost: step.cost * def.scale,
      state: bought.includes(id) ? 'taken' : done ? 'shut' : reached ? 'open' : 'later',
    }));
    if (!fork && !done) reached = false;
    return { fork, nodes };
  });
}
