<script lang="ts">
  import { untrack } from 'svelte';
  import { startAdjustment, type AdjustmentSession } from '../../services/effectSession';
  import { modals } from '../../stores/modals.svelte';
  import { curveFunction } from '../../lib/pixels';
  import { X } from '@lucide/svelte';

  let curveCanvas: HTMLCanvasElement | undefined = $state();
  const straight = () => [{ x: 0, y: 0 }, { x: 0.25, y: 0.25 }, { x: 0.75, y: 0.75 }, { x: 1, y: 1 }];

  /** Always sorted by x. */
  let points = $state.raw<{ x: number; y: number }[]>(straight());
  let draggingIdx = -1;
  let preview = $state(true);
  let session: AdjustmentSession | null = null;

  $effect(() => {
    if (!modals.curvesOpen) return;
    untrack(() => {
      session = startAdjustment('Curves');
      const adj = session.original;
      points = adj.curves?.points.length ? [...adj.curves.points].sort((a, b) => a.x - b.x) : straight();
      preview = true;
    });
    return () => { session = null; };
  });

  const values = () => ({ curves: { points } });

  function update() {
    if (preview) session?.set(values());
    else session?.reset();
  }

  function handleOk() {
    if (!preview) session?.set(values());
    session?.commit();
    modals.curvesOpen = false;
  }

  function handleCancel() {
    session?.cancel();
    modals.curvesOpen = false;
  }

  function close() { handleCancel(); }

  function reset() {
    points = straight();
    update();
  }

  $effect(() => { if (curveCanvas) drawCurve(); });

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

    const curve = curveFunction(points);
    ctx.strokeStyle = '#b482ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= w; x++) ctx.lineTo(x, (1 - Math.max(0, Math.min(1, curve(x / w)))) * h);
    ctx.stroke();

    for (let i = 0; i < points.length; i++) {
      const px = points[i].x * w;
      const py = (1 - points[i].y) * h;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b482ff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function position(e: MouseEvent) {
    const rect = curveCanvas!.getBoundingClientRect();
    const limit = (v: number) => Math.max(0, Math.min(1, v));
    return { x: limit((e.clientX - rect.left) / rect.width), y: limit(1 - (e.clientY - rect.top) / rect.height) };
  }

  const pointAt = (p: { x: number; y: number }) => points.findIndex(q => Math.hypot(p.x - q.x, p.y - q.y) < 0.06);

  function onPointerDown(e: PointerEvent) {
    try { curveCanvas?.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    const p = position(e);
    draggingIdx = pointAt(p);
    if (draggingIdx < 0) {
      points = [...points, p].sort((a, b) => a.x - b.x);
      draggingIdx = points.indexOf(p);
      update();
    }
  }

  function onPointerMove(e: PointerEvent) {
    if (draggingIdx < 0) return;
    const p = position(e);
    const last = points.length - 1;
    // End points stay at the edges, the others between their neighbours.
    const x = draggingIdx === 0 ? 0 : draggingIdx === last ? 1
      : Math.max(points[draggingIdx - 1].x + 0.01, Math.min(points[draggingIdx + 1].x - 0.01, p.x));
    points = points.map((q, i) => (i === draggingIdx ? { x, y: p.y } : q));
    update();
  }

  function onPointerUp() { draggingIdx = -1; }

  function removePoint(e: MouseEvent) {
    const i = pointAt(position(e));
    if (i <= 0 || i === points.length - 1) return;
    points = points.filter((_, k) => k !== i);
    update();
  }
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
            onpointercancel={onPointerUp}
            ondblclick={removePoint}
            title="Click to add a point, double-click to remove it"
            style="touch-action:none"></canvas>
        </div>
        <label class="checkbox-label">
          <input type="checkbox" checked={preview} onchange={(e) => { preview = e.currentTarget.checked; update(); }} />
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
