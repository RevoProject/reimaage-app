<script lang="ts">
  import { ui } from '../../stores/ui.svelte';
  import { editor } from '../../stores/editor.svelte';
  import { computeHistogram } from '../../services/imageUtils';
  import { X } from 'lucide-svelte';

  let canvasEl: HTMLCanvasElement | undefined = $state();

  $effect(() => {
    const _ = [editor.canvasImage, editor.canvas.width, editor.canvas.height];
    if (canvasEl) {
      drawHistogram(canvasEl);
    }
  });

  function drawHistogram(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (editor.mainCanvas) {
      const hist = computeHistogram(editor.mainCanvas);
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
          const idx = Math.floor((i / w) * 256);
          const val = (ch.data[idx] ?? 0) / maxVal;
          ctx.lineTo(i, h - val * h * 0.9);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = ch.color;
        ctx.fill();
      }
    } else {
      drawPlaceholderHistogram(ctx, w, h);
    }
  }

  function drawPlaceholderHistogram(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const channels = [
      { color: 'rgba(239, 68, 68, 0.6)' },
      { color: 'rgba(34, 197, 94, 0.6)' },
      { color: 'rgba(59, 130, 246, 0.6)' },
    ];
    for (const ch of channels) {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < w; i++) {
        const x = i / w;
        const val = Math.pow(Math.sin(x * Math.PI), 0.5) * (0.3 + Math.random() * 0.5);
        ctx.lineTo(i, h - val * h);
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
