<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { X } from 'lucide-svelte';

  let curveCanvas: HTMLCanvasElement | undefined = $state();
  let points = $state<{ x: number; y: number }[]>([
    { x: 0, y: 0 },
    { x: 0.25, y: 0.25 },
    { x: 0.75, y: 0.75 },
    { x: 1, y: 1 },
  ]);
  let origPoints = $state<string>('');
  let preview = $state(true);
  let draggingIdx = $state<number>(-1);

  $effect(() => {
    if (modals.curvesOpen) {
      const adj = editor.layers.find(l => l.id === editor.activeLayerId)?.adjustments;
      if (adj?.curves?.points && adj.curves.points.length > 0) {
        points = adj.curves.points.map(p => ({ ...p }));
      } else {
        points = [{ x: 0, y: 0 }, { x: 0.25, y: 0.25 }, { x: 0.75, y: 0.75 }, { x: 1, y: 1 }];
      }
      origPoints = JSON.stringify(points);
      preview = true;
    }
  });

  $effect(() => {
    if (curveCanvas && modals.curvesOpen) {
      drawCurve();
    }
  });

  $effect(() => {
    if (preview && modals.curvesOpen) {
      editor.adjustLayer(editor.activeLayerId, 'curves', { points: points.map(p => ({ ...p })) });
    }
  });

  function drawCurve() {
    if (!curveCanvas) return;
    const ctx = curveCanvas.getContext('2d');
    if (!ctx) return;
    const w = curveCanvas.width;
    const h = curveCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#1a1b24';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#333';
    ctx.lineWidth = 0.5;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo((i/4)*w, 0); ctx.lineTo((i/4)*w, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, (i/4)*h); ctx.lineTo(w, (i/4)*h); ctx.stroke();
    }

    ctx.strokeStyle = '#555';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();

    const sorted = [...points].sort((a, b) => a.x - b.x);
    ctx.strokeStyle = '#b482ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < sorted.length; i++) {
      const px = sorted[i].x * w;
      const py = (1 - sorted[i].y) * h;
      if (i === 0) ctx.moveTo(px, py);
      else {
        const prev = sorted[i - 1];
        const cpx1 = prev.x * w + (px - prev.x * w) * 0.5;
        const cpx2 = px - (px - prev.x * w) * 0.5;
        ctx.bezierCurveTo(cpx1, (1 - prev.y) * h, cpx2, py, px, py);
      }
    }
    ctx.stroke();

    for (let i = 0; i < sorted.length; i++) {
      const px = sorted[i].x * w;
      const py = (1 - sorted[i].y) * h;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b482ff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function onPointerDown(e: PointerEvent) {
    if (!curveCanvas) return;
    const rect = curveCanvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width);
    const my = 1 - ((e.clientY - rect.top) / rect.height);
    
    const sorted = [...points].sort((a, b) => a.x - b.x);
    for (let i = 0; i < sorted.length; i++) {
      const dx = mx - sorted[i].x;
      const dy = my - sorted[i].y;
      if (dx * dx + dy * dy < 0.01) {
        draggingIdx = i;
        return;
      }
    }
    const newPt = { x: mx, y: my };
    points = [...points, newPt].sort((a, b) => a.x - b.x);
    draggingIdx = points.findIndex(p => p.x === mx && p.y === my);
  }

  function onPointerMove(e: PointerEvent) {
    if (draggingIdx < 0 || !curveCanvas) return;
    const rect = curveCanvas.getBoundingClientRect();
    const mx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const my = Math.max(0, Math.min(1, 1 - ((e.clientY - rect.top) / rect.height)));
    
    const sorted = [...points].sort((a, b) => a.x - b.x);
    sorted[draggingIdx] = { x: mx, y: my };
    if (draggingIdx === 0) sorted[draggingIdx].x = 0;
    if (draggingIdx === sorted.length - 1) sorted[draggingIdx].x = 1;
    points = sorted;
  }

  function onPointerUp() { draggingIdx = -1; }

  function reset() {
    points = [{ x: 0, y: 0 }, { x: 0.25, y: 0.25 }, { x: 0.75, y: 0.75 }, { x: 1, y: 1 }];
  }

  function handleOk() {
    editor.pushHistory();
    modals.curvesOpen = false;
  }

  function handleCancel() {
    const orig = JSON.parse(origPoints);
    editor.adjustLayer(editor.activeLayerId, 'curves', { points: orig });
    modals.curvesOpen = false;
  }

  function close() { handleCancel(); }
</script>

{#if modals.curvesOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === "Escape") close(); }} role="dialog" aria-label="Curves">
      <div class="modal-header">
        <h2>Curves</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <div class="curve-wrap">
          <canvas bind:this={curveCanvas} width={220} height={220}
            onpointerdown={onPointerDown}
            onpointermove={onPointerMove}
            onpointerup={onPointerUp}
            onpointerleave={onPointerUp}></canvas>
        </div>
        <label class="checkbox-label">
          <input type="checkbox" bind:checked={preview} />
          Preview
        </label>
      </div>
      <div class="modal-footer">
        <button class="btn-reset" onclick={reset}>Reset</button>
        <button class="btn-cancel" onclick={handleCancel}>Cancel</button>
        <button class="btn-primary" onclick={handleOk}>OK</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; }
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 300px; max-width: 90vw; box-shadow: var(--shadow-lg); }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border); }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; }
  .curve-wrap { display: flex; justify-content: center; }
  .curve-wrap canvas { border-radius: var(--radius-sm); cursor: crosshair; touch-action: none; }
  .checkbox-label { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-secondary); cursor: pointer; }
  .checkbox-label input[type="checkbox"] { accent-color: var(--accent); }
  .modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-reset { padding: 6px 12px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; margin-right: auto; }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-primary { padding: 6px 16px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 500; }
</style>
