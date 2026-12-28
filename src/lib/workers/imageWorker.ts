/// <reference lib="webworker" />

import type { WorkerJob, WorkerResponse } from './workerTypes';
import { floodFill, runFilter } from '../pixels';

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
    case 'feather-mask': return processFeatherMask(job.data);
    case 'expand-mask': return processExpandMask(job.data);
    case 'contract-mask': return processContractMask(job.data);
    case 'thumbnail': return processThumbnail(job.data);
    default: throw new Error(`Unknown job type: ${job.type}`);
  }
}

function processFloodFill(data: { imageData: { data: ArrayBuffer; width: number; height: number }; startX: number; startY: number; tolerance: number }): any {
  const { imageData, startX, startY, tolerance } = data;
  const d = new Uint8ClampedArray(imageData.data);
  const w = imageData.width;
  const h = imageData.height;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || startX < 0 || startX >= w || startY < 0 || startY >= h) {
    throw new Error('Invalid flood-fill bounds');
  }
  const selected = floodFill(d, w, h, [startY * w + startX], Math.max(0, Math.min(255, tolerance)));
  const mask = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < selected.length; p++) if (selected[p]) mask.fill(255, p * 4, p * 4 + 4);
  return { width: w, height: h, maskData: mask.buffer };
}

function processFeatherMask(data: { maskData: ArrayBuffer; width: number; height: number; radius: number }): any {
  const { width, height, radius } = data;
  const src = new Uint8ClampedArray(data.maskData);
  const dst = new Uint8ClampedArray(src.length);
  const passes = Math.max(1, Math.round(radius / 2));
  const r = Math.max(1, Math.floor(radius / passes));

  let current = src;
  let output = dst;

  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let sum = 0, count = 0;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              sum += current[(ny * width + nx) * 4];
              count++;
            }
          }
        }
        const val = Math.round(sum / count);
        const idx = (y * width + x) * 4;
        output[idx] = val; output[idx+1] = val; output[idx+2] = val; output[idx+3] = val;
      }
    }
    [current, output] = [output, current];
  }

  return { width, height, maskData: current.buffer };
}

function processExpandMask(data: { maskData: ArrayBuffer; width: number; height: number; pixels: number }): any {
  const { width, height, pixels } = data;
  const src = new Uint8ClampedArray(data.maskData);
  const dst = new Uint8ClampedArray(src.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (src[idx] > 0) {
        for (let dy = -pixels; dy <= pixels; dy++) {
          for (let dx = -pixels; dx <= pixels; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              const nidx = (ny * width + nx) * 4;
              dst[nidx] = 255; dst[nidx+1] = 255; dst[nidx+2] = 255; dst[nidx+3] = 255;
            }
          }
        }
      }
    }
  }

  return { width, height, maskData: dst.buffer };
}

function processContractMask(data: { maskData: ArrayBuffer; width: number; height: number; pixels: number }): any {
  const { width, height, pixels } = data;
  const src = new Uint8ClampedArray(data.maskData);
  const dst = new Uint8ClampedArray(src.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      let inside = true;
      outer:
      for (let dy = -pixels; dy <= pixels; dy++) {
        for (let dx = -pixels; dx <= pixels; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height || src[(ny * width + nx) * 4] === 0) {
            inside = false;
            break outer;
          }
        }
      }
      if (inside) {
        dst[idx] = 255; dst[idx+1] = 255; dst[idx+2] = 255; dst[idx+3] = 255;
      }
    }
  }

  return { width, height, maskData: dst.buffer };
}

function processThumbnail(data: { imageData: ImageData; maxSize: number }): any {
  const { maxSize } = data;
  return { width: data.imageData.width, height: data.imageData.height };
}
