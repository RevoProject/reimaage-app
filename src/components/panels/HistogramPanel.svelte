<script lang="ts">
  import { ui } from '../../stores/ui.svelte';
  import { editor } from '../../stores/editor.svelte';
  import { computeHistogram } from '../../services/imageUtils';
  import { makeCanvas } from '../../lib/rendering/composite';
  import { X } from '@lucide/svelte';

  let canvasEl: HTMLCanvasElement | undefined = $state();

  $effect(() => {
    void [editor.contentVersion, editor.canvas.width, editor.canvas.height, canvasEl];
    // Waits for the canvas to be redrawn and skips the steps in between.
    const timer = setTimeout(() => { if (canvasEl) drawHistogram(canvasEl); }, 120);
    return () => clearTimeout(timer);
  });

  function drawHistogram(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')!;
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    const source = editor.mainCanvas;
    if (!source) return;

    // A reduced copy has practically the same distribution and is much faster to read.
    const scale = Math.min(1, 512 / Math.max(source.width, source.height));
    const sample = makeCanvas(source.width * scale, source.height * scale);
    const sampleCtx = sample.getContext('2d')!;
    sampleCtx.imageSmoothingEnabled = false;
    sampleCtx.drawImage(source, 0, 0, sample.width, sample.height);
    const hist = computeHistogram(sample);
    const maxVal = Math.max(...hist.r, ...hist.g, ...hist.b, 1);

    const channels = [
      { data: hist.r, color: 'rgba(239, 68, 68, 0.7)' },
      { data: hist.g, color: 'rgba(34, 197, 94, 0.7)' },
      { data: hist.b, color: 'rgba(59, 130, 246, 0.7)' },
    ];
    for (const ch of channels) {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < w; i++) {
        const idx = Math.round((i / (w - 1)) * 255);
        ctx.lineTo(i, h - ((ch.data[idx] ?? 0) / maxVal) * h * 0.9);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = ch.color;
      ctx.fill();
    }
  }
</script>

{#if ui.histogramOpen}
  <div class="panel">
    <div class="panel-header">
      <span>Histogram</span>
      <button onclick={() => ui.toggleHistogram()}>
        <X size={14} />
      </button>
    </div>
    <div class="histogram-container">
      <canvas bind:this={canvasEl} width={248} height={80}></canvas>
    </div>
  </div>
{/if}

<style>
  .panel { border-bottom: 1px solid var(--border); }
  .panel-header { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; font-size: 12px; font-weight: 600; color: var(--text-primary); border-bottom: 1px solid var(--border); }
  .panel-header button { color: var(--text-muted); padding: 2px; display: flex; align-items: center; justify-content: center; border-radius: var(--radius-sm); }
  .panel-header button:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .histogram-container { padding: 8px 12px; }
  canvas { width: 100%; height: 80px; border-radius: var(--radius-sm); background: var(--bg-secondary); }
</style>
