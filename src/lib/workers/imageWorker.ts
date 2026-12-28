/// <reference lib="webworker" />

import type { WorkerJob, WorkerResponse } from './workerTypes';
import { floodFill, heal, runFilter, similarPixels } from '../pixels';

self.onmessage = (e: MessageEvent<WorkerJob>) => {
  const job = e.data;
  try {
    const result = processJob(job);
    const response: WorkerResponse = { id: job.id, type: 'success', result };
    self.postMessage(response);
  } catch (err) {
    const response: WorkerResponse = { id: job.id, type: 'error', error: String(err) };
    self.postMessage(response);
  }
};

function processJob(job: WorkerJob): any {
  switch (job.type) {
    case 'flood-fill': return processFloodFill(job.data);
    case 'filter': return runFilter(job.data.name, job.data.pixels, job.data.width, job.data.height, job.data.params);
    case 'heal': return heal(job.data.target, job.data.source, job.data.mask, job.data.width, job.data.height);
    default: throw new Error(`Unknown job type: ${job.type}`);
  }
}

function processFloodFill(data: { imageData: { data: ArrayBuffer; width: number; height: number }; startX: number; startY: number; tolerance: number; contiguous: boolean }): any {
  const { imageData, startX, startY, contiguous } = data;
  const tolerance = Math.max(0, Math.min(255, data.tolerance));
  const d = new Uint8ClampedArray(imageData.data);
  const w = imageData.width;
  const h = imageData.height;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || startX < 0 || startX >= w || startY < 0 || startY >= h) {
    throw new Error('Invalid flood-fill bounds');
  }
  const start = startY * w + startX;
  const selected = contiguous ? floodFill(d, w, h, [start], tolerance) : similarPixels(d, w, h, start, tolerance);
  const mask = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < selected.length; p++) if (selected[p]) mask.fill(255, p * 4, p * 4 + 4);
  return { width: w, height: h, maskData: mask.buffer };
}
