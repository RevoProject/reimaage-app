import type { WorkerJob, WorkerJobType, WorkerResponse } from './workerTypes';

let worker: Worker | null = null;
let jobIdCounter = 0;
const pendingJobs: Map<string, { resolve: (v: any) => void; reject: (e: Error) => void; generation: number }> = new Map();
let currentGeneration = 0;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./imageWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const { id, type } = e.data;
      const pending = pendingJobs.get(id);
      if (!pending) return;
      if (pending.generation !== currentGeneration) {
        pendingJobs.delete(id);
        return;
      }
      pendingJobs.delete(id);
      if (type === 'success') {
        pending.resolve(e.data.result);
      } else {
        pending.reject(new Error(e.data.error));
      }
    };
    worker.onerror = (e) => {
      console.error('[ReImaage Worker]', e.message);
      for (const job of pendingJobs.values()) job.reject(new Error(e.message || 'Worker failed'));
      pendingJobs.clear();
      worker = null;
    };
  }
  return worker;
}

export function runWorkerJob<T = any>(type: WorkerJobType, data: any): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = `job-${++jobIdCounter}`;
    pendingJobs.set(id, { resolve, reject, generation: currentGeneration });
    try {
      getWorker().postMessage({ id, type, data } satisfies WorkerJob);
    } catch (err) {
      pendingJobs.delete(id);
      reject(err);
    }
  });
}

export function invalidatePendingJobs(): void {
  currentGeneration++;
}

export function terminateWorker(): void {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  pendingJobs.clear();
}

export function isWorkerAvailable(): boolean {
  return typeof Worker !== 'undefined';
}
