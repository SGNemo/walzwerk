import { parentPort } from 'node:worker_threads';
import { measure } from './measure.ts';
import { play } from './play.ts';
import type { Job } from './measure.ts';
import type { PlayJob } from './play.ts';

parentPort!.on('message', (job: Job | PlayJob) => parentPort!.postMessage(job.kind === 'play' ? play(job) : measure(job)));
