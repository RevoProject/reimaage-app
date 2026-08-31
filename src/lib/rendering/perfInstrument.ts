interface PerfMetrics {
  renderCount: number;
  totalRenderMs: number;
  lastRenderMs: number;
  slowFrames: number;
  workerJobTimes: Record<string, number[]>;
}

const metrics: PerfMetrics = {
  renderCount: 0,
  totalRenderMs: 0,
  lastRenderMs: 0,
  slowFrames: 0,
  workerJobTimes: {},
};

export function measureRender(fn: () => void): void {
  const start = performance.now();
  fn();
  const duration = performance.now() - start;
  metrics.renderCount++;
  metrics.totalRenderMs += duration;
  metrics.lastRenderMs = duration;
  if (duration > 16.67) metrics.slowFrames++;
}

export function recordWorkerJob(type: string, durationMs: number): void {
  if (!metrics.workerJobTimes[type]) metrics.workerJobTimes[type] = [];
  const arr = metrics.workerJobTimes[type];
  arr.push(durationMs);
  if (arr.length > 20) arr.shift();
}

export function getPerfMetrics() {
  return {
    renderCount: metrics.renderCount,
    averageRenderMs: metrics.renderCount > 0 ? Math.round(metrics.totalRenderMs / metrics.renderCount * 10) / 10 : 0,
    lastRenderMs: Math.round(metrics.lastRenderMs * 10) / 10,
    slowFrames: metrics.slowFrames,
    workerJobTimes: Object.fromEntries(
      Object.entries(metrics.workerJobTimes).map(([k, v]) => [
        k,
        { avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10, count: v.length },
      ])
    ),
  };
}

export function resetPerfMetrics(): void {
  metrics.renderCount = 0;
  metrics.totalRenderMs = 0;
  metrics.lastRenderMs = 0;
  metrics.slowFrames = 0;
  metrics.workerJobTimes = {};
}
