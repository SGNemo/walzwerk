import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Job, Result } from './measure.ts';
import type { PlayJob, Run } from './play.ts';

const workers: Worker[] = [];
/** Runs all jobs on all cores and returns the results in order. */
export async function runAll(jobs: Job[]): Promise<Result[]>;
export async function runAll(jobs: PlayJob[]): Promise<Run[]>;
export async function runAll(jobs: (Job | PlayJob)[]): Promise<unknown[]> {
  const { length } = workers;
  for (let i = 0; i < availableParallelism(); i++) workers.push(new Worker(new URL("./worker.ts", import.meta.url)));
  const mine = workers.slice(length);
  const out: unknown[] = [];
  let next = 0;
  await Promise.all(mine.map(async (w) => {
    while (next < jobs.length) {
      const i = next++;
      out[i] = await new Promise((done, fail) => { w.removeAllListeners(); w.once('message', done); w.once('error', fail); w.postMessage(jobs[i]); });
    }
  }));
  return out;
}
export const stop = () => Promise.all(workers.map((w) => w.terminate()));
