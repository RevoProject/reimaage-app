import type { WorkerJob, WorkerJobType, WorkerResponse } from './workerTypes';

/** The job was stopped because its result is no longer needed. */
export class JobCancelled extends Error {}

let worker: Worker | null = null;
let jobIdCounter = 0;
const pendingJobs = new Map<string, { type: WorkerJobType; resolve: (v: any) => void; reject: (e: Error) => void }>();

function stopWorker(reason: Error): void {
  worker?.terminate();
  worker = null;
  for (const job of pendingJobs.values()) job.reject(reason);
  pendingJobs.clear();
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./imageWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const pending = pendingJobs.get(e.data.id);
      if (!pending) return;
      pendingJobs.delete(e.data.id);
      if (e.data.type === 'success') pending.resolve(e.data.result);
      else pending.reject(new Error(e.data.error));
    };
    worker.onerror = (e) => {
      console.error('[ReImaage Worker]', e.message);
      stopWorker(new Error(e.message || 'Worker failed'));
    };
  }
  return worker;
}

export function runWorkerJob<T = any>(type: WorkerJobType, data: any): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = `job-${++jobIdCounter}`;
    pendingJobs.set(id, { type, resolve, reject });
    try {
      getWorker().postMessage({ id, type, data } satisfies WorkerJob);
    } catch (err) {
      pendingJobs.delete(id);
      reject(err);
    }
  });
}

/** Stops unfinished jobs of this kind, so that a slow, outdated one does not hold up the next. */
export function cancelJobs(type: WorkerJobType): void {
  const running = [...pendingJobs.values()];
  if (running.length > 0 && running.every(job => job.type === type)) stopWorker(new JobCancelled());
}
