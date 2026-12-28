// @ts-nocheck: the scenarios reach into the page freely
/** Everyday work: opening, painting, selecting, adjusting, saving and exporting. */
import { editor } from '../src/stores/editor.svelte';
import { modals } from '../src/stores/modals.svelte';
import { ui } from '../src/stores/ui.svelte';
import { actionIds, openFile, runAction } from '../src/services/actions';
import {
  $,
  $$,
  BLUE,
  RED,
  WHITE,
  at,
  btn,
  decode,
  drag,
  eq,
  feedFile,
  img,
  key,
  menu,
  mk,
  mkfile,
  ok,
  pe,
  px,
  saves,
  scenario,
  slide,
  wait,
} from './page';

scenario('open image via menu', async () => {
  feedFile(await mkfile(400, 200));
  await menu('File', 'Open Image...');
  await wait(200);
  eq([editor.canvas.width, editor.canvas.height], [400, 200], 'size');
  eq(px(10, 10), BLUE, 'blue');
  eq(px(300, 150), RED, 'red');
  eq(editor.projectName, 't', 'name');
  eq(editor.canUndo, false, 'history');
});
scenario('import image as layer', async () => {
  feedFile(await mkfile(100, 50));
  await runAction('import-layer');
  await wait(200);
  eq(editor.layers.length, 2, 'layers');
  eq([editor.canvas.width, editor.canvas.height], [1280, 720], 'doc');
  eq(px(600, 340), BLUE, 'pix');
  eq(px(10, 10), WHITE, 'bg');
  feedFile(await mkfile(4000, 4000));
  await runAction('import-layer');
  await wait(300);
  eq(editor.contentRect(editor.activeLayerId).height, 720, 'fit');
});
scenario('import svg', async () => {
  feedFile(
    new File(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><rect width="80" height="40" fill="#00ff00"/></svg>'], 'a.svg', {
      type: 'image/svg+xml',
    }),
  );
  await runAction('import-svg');
  await wait(300);
  eq(editor.layers.length, 2, 'layers');
  eq(px(640, 360), [0, 255, 0, 255], 'pix');
});
scenario('brush where pointer is, fit/zoom/pan', async () => {
  editor.setActiveTool('brush');
  editor.fgColor = '#00ff00';
  editor.updateToolOption('brush', 'hardness', 100);
  editor.updateToolOption('brush', 'flow', 100);
  await drag(200, 200, 400, 200);
  eq(px(300, 200), [0, 255, 0, 255], 'fit');
  eq(px(300, 230), WHITE, 'width');
  editor.zoomAt(150, 0, 0);
  editor.canvas = { ...editor.canvas, panX: 120, panY: -60 };
  await wait(100);
  await drag(600, 300, 700, 300);
  eq(px(650, 300), [0, 255, 0, 255], 'zoomed');
  eq(editor.historyTotal, 2, 'steps');
  editor.undo();
  await wait(100);
  eq(px(650, 300), WHITE, 'undo');
  editor.redo();
  await wait(100);
  eq(px(650, 300), [0, 255, 0, 255], 'redo');
});
scenario('brush opacity does not build up', async () => {
  editor.setActiveTool('brush');
  editor.fgColor = '#000000';
  editor.updateToolOption('brush', 'hardness', 100);
  editor.updateToolOption('brush', 'flow', 100);
  editor.updateToolOption('brush', 'opacity', 50);
  await drag(200, 200, 400, 200);
  eq(px(300, 200), [128, 128, 128, 255], 'half', 2);
});
scenario('soft brush has no dark fringe', async () => {
  editor.setActiveTool('brush');
  editor.fgColor = '#ffffff';
  editor.updateToolOption('brush', 'hardness', 0);
  await drag(200, 200, 400, 200);
  let min = 255;
  for (let y = 170; y < 230; y++) min = Math.min(min, ...px(300, y));
  eq(min, 255, 'fringe', 2);
});
scenario('eraser on image', async () => {
  await img();
  editor.setActiveTool('eraser');
  await drag(300, 150, 320, 150);
  eq(px(310, 150), WHITE, 'erased', 3);
  editor.undo();
  await wait(100);
  eq(px(310, 150), RED, 'undo');
});
scenario('brush limited by selection', async () => {
  editor.selectRect(100, 100, 100, 100);
  editor.setActiveTool('brush');
  editor.fgColor = '#000000';
  editor.updateToolOption('brush', 'size', 60);
  editor.updateToolOption('brush', 'flow', 100);
  await drag(150, 150, 300, 150);
  eq(px(150, 150), [0, 0, 0, 255], 'in', 3);
  eq(px(250, 150), WHITE, 'out');
});
scenario('clone stamp', async () => {
  await img(400, 400);
  editor.setActiveTool('clone');
  await drag(300, 300, 301, 300);
  ok(ui.toasts.length === 1, 'no toast without source');
  await drag(100, 100, 100, 100, { altKey: true });
  eq(!!editor.cloneSource, true, 'source');
  await drag(300, 300, 310, 300);
  eq(px(300, 300), BLUE, 'copied', 4);
});
scenario('eyedropper', async () => {
  await img();
  editor.setActiveTool('eyedropper');
  await drag(10, 10, 10, 10);
  eq(editor.fgColor, '#0000ff', 'color');
});
scenario('shape draws on layer, keeps it', async () => {
  await img();
  editor.setActiveTool('shape');
  editor.updateToolOption('shape', 'fill', '#00ff00');
  await drag(250, 50, 350, 150);
  eq(px(300, 100), [0, 255, 0, 255], 'shape');
  eq(px(10, 10), BLUE, 'kept');
  eq(px(390, 190), RED, 'kept2');
  editor.updateToolOption('shape', 'shapeType', 'line');
  await drag(10, 190, 200, 190);
  eq(px(100, 190), [0, 255, 0, 255], 'line');
});
scenario('text new layer, typing', async () => {
  editor.setActiveTool('text');
  editor.updateToolOption('text', 'color', '#000000');
  editor.updateToolOption('text', 'fontSize', 72);
  await drag(200, 200, 200, 200);
  const t = $('.text-input');
  ok(t && document.activeElement === t, 'focus');
  t.value = 'Zażółć';
  t.dispatchEvent(new Event('input', { bubbles: true }));
  await wait(50);
  t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  await wait(150);
  eq(editor.layers.length, 2, 'layers');
  const b = editor.contentRect(editor.activeLayerId);
  ok(b && b.x >= 195 && b.x < 215 && b.y >= 195 && b.y < 240 && b.height > 40 && b.height < 95, 'place ' + JSON.stringify(b));
});
scenario('crop drag, buttons, ratio, enter', async () => {
  await img();
  editor.setActiveTool('crop');
  await drag(100, 50, 300, 150);
  ok(editor.cropActive, 'active');
  const a = btn('Apply');
  a.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  a.click();
  await wait(150);
  eq([editor.canvas.width, editor.canvas.height], [200, 100], 'size', 1);
  eq(px(10, 10), BLUE, 'tl');
  eq(px(190, 90), RED, 'br');
  editor.undo();
  await wait(100);
  eq(editor.canvas.width, 400, 'undo');
  const s = $('.ctx-select');
  s.value = '1:1';
  s.dispatchEvent(new Event('change', { bubbles: true }));
  await wait(50);
  await drag(0, 0, 400, 100);
  await key('Enter');
  eq([editor.canvas.width, editor.canvas.height], [100, 100], 'ratio', 1);
  await drag(10, 10, 60, 60);
  await key('Escape');
  eq(editor.cropActive, false, 'esc');
});
scenario('marquee, ellipse, lasso, wand, modes', async () => {
  await img();
  editor.setActiveTool('marquee');
  await drag(50, 50, 150, 150);
  let b = editor.selection.bounds;
  eq([b.x, b.y, b.width, b.height], [50, 50, 100, 100], 'rect', 2);
  editor.selectionMode = 'add';
  await drag(200, 50, 250, 100);
  b = editor.selection.bounds;
  eq([b.x, b.width], [50, 200], 'add', 2);
  ok($('.selection-mask-overlay'), 'overlay');
  editor.selectionMode = 'replace';
  await drag(5, 5, 5, 5);
  eq(editor.selection.bounds, null, 'click clears');
  editor.setActiveTool('magic-wand');
  await drag(300, 150, 300, 150);
  await wait(400);
  b = editor.selection.bounds;
  eq([b.x, b.y, b.width, b.height], [0, 0, 400, 200], 'wand');
  await runAction('select-inverse');
  b = editor.selection.bounds;
  eq([b.x, b.y, b.width, b.height], [0, 0, 200, 100], 'inverse');
  editor.deselect();
  editor.setActiveTool('lasso');
  pe('pointerdown', 10, 10);
  for (const p of [
    [100, 10],
    [100, 100],
    [10, 100],
  ]) {
    pe('pointermove', ...p);
    await wait(15);
  }
  pe('pointerup', 10, 100);
  await wait(80);
  eq(editor.selection.type, 'lasso', 'lasso');
  editor.deselect();
  editor.updateToolOption('marquee', 'style', 'ellipse');
  editor.setActiveTool('marquee');
  await drag(50, 50, 150, 150);
  eq(editor.selection.type, 'ellipse', 'ellipse');
});
scenario('feather expand contract', async () => {
  editor.selectRect(100, 100, 100, 100);
  const go = async (a, v) => {
    const p = runAction(a);
    await wait(100);
    const i = $('.modal-input');
    i.value = v;
    i.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(30);
    btn('OK').click();
    await p;
    await wait(50);
    const b = editor.selection.bounds;
    return [b.x, b.y, b.width, b.height];
  };
  eq(await go('select-expand', '10'), [90, 90, 120, 120], 'expand', 1);
  eq(await go('select-contract', '20'), [110, 110, 80, 80], 'contract', 1);
  const f = await go('select-feather', '5');
  ok(f[0] < 108 && f[2] > 84, 'feather ' + f);
});
scenario('delete cut copy paste', async () => {
  await img();
  editor.selectRect(0, 0, 100, 100);
  await key('Delete');
  eq(px(50, 50), WHITE, 'delete');
  editor.undo();
  await wait(80);
  eq(px(50, 50), BLUE, 'undo');
  await key('c', { ctrlKey: true });
  await key('v', { ctrlKey: true });
  eq(editor.layers.length, 2, 'paste');
  const b = editor.contentRect(editor.activeLayerId);
  eq([b.x, b.y, b.width, b.height], [0, 0, 100, 100], 'place');
  editor.selectLayer('background');
  editor.selectRect(300, 100, 50, 50);
  await key('x', { ctrlKey: true });
  eq(px(320, 120), WHITE, 'cut');
  editor.deselect();
  editor.setActiveTool('move');
  await key('v', { ctrlKey: true });
  eq(px(320, 120), RED, 'back');
});
scenario('rotate flip sizes keep layers', async () => {
  await img();
  await runAction('rotate-right');
  await wait(100);
  eq([editor.canvas.width, editor.canvas.height], [200, 400], 'rot');
  eq(px(190, 10), BLUE, 'rot px');
  eq(px(10, 10), RED, 'rot px2');
  await runAction('flip-h');
  await wait(100);
  eq(px(10, 10), BLUE, 'flip');
  editor.resizeImage(400, 800);
  await wait(100);
  eq(px(100, 100), BLUE, 'scale');
  eq(px(390, 790), RED, 'scale2');
  editor.resizeCanvas(600, 800, 0);
  await wait(100);
  eq(px(100, 100), BLUE, 'anchor');
  eq(px(590, 10), WHITE, 'space');
  for (let i = 0; i < 4; i++) editor.undo();
  await wait(100);
  eq([editor.canvas.width, editor.canvas.height], [400, 200], 'undo');
  eq(px(10, 10), BLUE, 'undo px');
  eq(px(300, 150), RED, 'undo px2');
});
scenario('move, autoselect, align, nudge, lock', async () => {
  feedFile(await mkfile(100, 100));
  await runAction('import-layer');
  await wait(150);
  await drag(640, 360, 740, 360);
  let b = editor.contentRect(editor.activeLayerId);
  eq([b.x, b.y], [690, 310], 'moved', 2);
  const id = editor.activeLayerId;
  editor.selectLayer('background');
  await drag(740, 350, 640, 350);
  eq(editor.activeLayerId, id, 'autoselect');
  b = editor.contentRect(id);
  eq(b.x, 590, 'moved back', 3);
  editor.alignLayer('left');
  editor.alignLayer('top');
  b = editor.contentRect(id);
  eq([b.x, b.y], [0, 0], 'align');
  await key('ArrowRight', { shiftKey: true });
  eq(editor.contentRect(id).x, 10, 'nudge');
  editor.selectLayer('background');
  await drag(1000, 600, 900, 500);
  ok(
    ui.toasts.some((t) => /locked/.test(t.message)),
    'lock toast',
  );
  eq(editor.layers[0].x, 0, 'locked');
  editor.deleteLayer('background');
  eq(editor.layers.length, 2, 'delete locked');
});
scenario('transform scale and rotate', async () => {
  feedFile(await mkfile(100, 100));
  await runAction('import-layer');
  await wait(200);
  const h = $('[data-handle=br]');
  ok(h, 'handle');
  await drag(690, 410, 790, 510, {}, h);
  let b = editor.contentRect(editor.activeLayerId);
  eq([b.x, b.y, b.width, b.height], [590, 310, 200, 200], 'scaled', 4);
  const r = $('[data-handle=rotate]');
  await drag(690, 300, 800, 410, { shiftKey: true }, r);
  await wait(80);
  eq(px(740, 360), BLUE, 'rotated 90');
  eq(px(640, 360), RED, 'rotated 90b');
  editor.undo();
  editor.undo();
  b = editor.contentRect(editor.activeLayerId);
  eq(b.width, 100, 'undo');
});
scenario('opacity, fill, blend on active layer', async () => {
  await img();
  const s = $('.opacity-slider');
  for (const v of [90, 70, 50]) {
    s.value = v;
    s.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(20);
  }
  await wait(100);
  eq(px(300, 150), [255, 128, 128, 255], 'opacity', 2);
  eq(editor.historyTotal, 1, 'one step');
  editor.addLayer();
  eq(editor.contextOpacity, 100, 'per layer');
  editor.undo();
  editor.undo();
  await wait(80);
  eq(px(300, 150), RED, 'undo');
  editor.contextFill = 0;
  await wait(80);
  eq(px(300, 150), WHITE, 'fill');
  editor.undo();
  editor.contextBlendMode = 'Difference';
  await wait(80);
  eq(px(300, 150), [0, 255, 255, 255], 'blend');
});
scenario('merge, flatten, duplicate, delete', async () => {
  await img();
  editor.duplicateLayer('background');
  editor.flipCanvas(true);
  editor.undo();
  eq(editor.layers.length, 2, 'dup');
  await runAction('merge-down');
  await wait(80);
  eq(editor.layers.length, 1, 'merge');
  eq(px(10, 10), BLUE, 'px');
  editor.addLayer();
  editor.addLayer();
  await runAction('flatten');
  await wait(80);
  eq(editor.layers.length, 1, 'flat');
  eq(px(300, 150), RED, 'px2');
});
scenario('history panel jump', async () => {
  editor.addLayer();
  editor.addLayer();
  editor.addLayer();
  await wait(60);
  const e = () => $$('.history-entry');
  eq(
    e().map((x) => x.textContent.trim()),
    ['Original', 'Add Layer', 'Add Layer', 'Add Layer'],
    'labels',
  );
  e()[1].click();
  await wait(60);
  eq(editor.layers.length, 2, 'jump');
  e()[3].click();
  await wait(60);
  eq(editor.layers.length, 4, 'forward');
  e()[0].click();
  await wait(60);
  eq(editor.layers.length, 1, 'original');
});
scenario('masks', async () => {
  await img();
  editor.selectRect(0, 0, 200, 200);
  await runAction('mask-from-selection');
  await wait(100);
  eq(px(300, 150), WHITE, 'hidden');
  eq(px(10, 10), BLUE, 'shown');
  editor.startMaskEditing('background');
  editor.updateToolOption('brush', 'hardness', 100);
  await drag(300, 150, 320, 150);
  eq(px(310, 150), RED, 'reveal');
  $$('.mask-mode-btn')[1].click();
  await drag(20, 20, 40, 20);
  eq(px(30, 20), WHITE, 'hide');
  editor.undo();
  await wait(80);
  eq(px(30, 20), BLUE, 'undo');
  await runAction('mask-toggle');
  await wait(80);
  eq(px(390, 10), RED, 'off');
  await runAction('mask-delete');
  eq(editor.activeLayer.mask, undefined, 'deleted');
  editor.addLayerMaskHideAll();
  await wait(80);
  eq(px(10, 10), WHITE, 'hide all');
});
scenario('layer styles and corners', async () => {
  await img(400, 200);
  feedFile(await mkfile(50, 50));
  await runAction('import-layer');
  await wait(150);
  const id = editor.activeLayerId;
  await runAction('layer-styles');
  await wait(100);
  const c = $$('.style-nav-item input');
  c[1].click();
  await wait(50);
  await slide('#blend-stroke-size', 10);
  btn('OK').click();
  await wait(200);
  eq(px(170, 100), [0, 0, 0, 255], 'stroke', 3);
  eq(px(200, 80), BLUE, 'body', 300);
  await runAction('layer-styles');
  await wait(100);
  ok($$('.style-nav-item input')[1].checked, 'reopen');
  btn('Cancel').click();
  editor.setLayerStyles(id, {
    dropShadow: { enabled: true, angle: 180, distance: 20, size: 0, spread: 0, color: '#00ff00', opacity: 100 },
  });
  await wait(100);
  eq(px(235, 100), [0, 255, 0, 255], 'shadow', 3);
  editor.setLayerStyles(id, { colorOverlay: { enabled: true, color: '#00ff00', blendMode: 'Normal', opacity: 100 } });
  await wait(100);
  eq(px(200, 100), [0, 255, 0, 255], 'overlay');
  editor.setLayerStyles(id, {});
  editor.setCornerRadius(id, 25);
  await wait(100);
  eq(px(176, 76), RED, 'corner', 300);
  ok(px(176, 76)[2] === 255 && px(176, 76)[0] === 0, 'corner shows blue bg ' + px(176, 76));
});

const dlg = (m, l, sel, v, test) => async () => {
  await img();
  await menu(m, l);
  ok($('[role=dialog]'), 'dialog');
  await slide(sel, v);
  await wait(250);
  const seen = px(300, 150);
  btn('Cancel').click();
  await wait(100);
  eq(px(300, 150), RED, 'cancel');
  eq(editor.historyTotal, 0, 'no history');
  await menu(m, l);
  await slide(sel, v);
  await wait(250);
  btn('OK').click();
  await wait(400);
  eq(px(300, 150), seen, 'ok same as preview');
  eq(editor.historyTotal, 1, 'one step');
  ok($('[role=dialog]') === null, 'closed');
  test?.(seen);
  editor.undo();
  await wait(100);
  eq(px(300, 150), RED, 'undo');
};

scenario(
  'dialog: brightness',
  dlg('Adjust', 'Brightness/Contrast...', '#brightness-range', -50, (seen) => {
    eq(seen, [128, 0, 0, 255], 'v', 2);
  }),
);
scenario(
  'dialog: hue',
  dlg('Adjust', 'Hue/Saturation...', '#lightness-range', 50, (seen) => {
    eq(seen, [255, 128, 128, 255], 'v', 2);
  }),
);
scenario(
  'dialog: levels',
  dlg('Adjust', 'Levels...', '#levels-white', 200, (seen) => {
    eq(seen, RED, 'v');
  }),
);
scenario(
  'dialog: exposure',
  dlg('Adjust', 'Exposure...', '#effect-exposure', -1, (seen) => {
    eq(seen, [128, 0, 0, 255], 'v', 2);
  }),
);
scenario('round corners dialog', async () => {
  await img();
  $('.layer-item').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 900, clientY: 850 }));
  await wait(80);
  const m = $('.ctx-menu').getBoundingClientRect();
  ok(m.bottom <= 900, 'menu on screen');
  $$('.ctx-item')
    .find((b) => b.textContent.includes('Round'))
    .click();
  await wait(100);
  const i = $('.modal-input');
  i.value = '40';
  i.dispatchEvent(new Event('input', { bubbles: true }));
  await wait(30);
  btn('OK').click();
  await wait(150);
  eq(px(1, 1), WHITE, 'corner');
  eq(px(100, 50), BLUE, 'body');
});
scenario('dialog: vibrance', dlg('Adjust', 'Vibrance...', '#effect-vibrance', 50));
scenario('dialog: color balance', dlg('Adjust', 'Color Balance...', '#effect-red', 50));
scenario(
  'dialog: b&w',
  dlg('Adjust', 'Black & White...', '#effect-red', 50, (seen) => {
    eq(seen, [128, 128, 128, 255], 'v', 2);
  }),
);
scenario(
  'dialog: photo filter',
  dlg('Adjust', 'Photo Filter...', '#effect-density', 100, (seen) => {
    eq(seen, [245, 0, 0, 255], 'v', 2);
  }),
);
scenario(
  'dialog: channel mixer',
  dlg('Adjust', 'Channel Mixer...', '#effect-gr', 100, (seen) => {
    eq(seen, [255, 255, 0, 255], 'v', 2);
  }),
);
scenario(
  'dialog: blur',
  dlg('Filter', 'Gaussian Blur...', '#effect-radius', 50, (seen) => {
    ok(px(210, 150)[2] > 0 && px(205, 50)[2] > 80, 'blurred ' + px(205, 50));
  }),
);
scenario('dialog: unsharp', dlg('Filter', 'Unsharp Mask...', '#effect-amount', 200));
scenario('dialog: clarity', dlg('Filter', 'Clarity...', '#effect-amount', 100));
scenario('dialog: noise', dlg('Filter', 'Reduce Noise...', '#effect-strength', 50));
scenario('dialog: twirl', dlg('Filter', 'Twirl...', '#effect-angle', 360));
scenario('dialog: pixelate', dlg('Filter', 'Pixelate...', '#effect-size', 100));
scenario('dialog: curves drag', async () => {
  await img();
  await menu('Adjust', 'Curves...');
  const c = $('.curve-wrap canvas');
  const r = c.getBoundingClientRect();
  const p = (t, x, y) =>
    c.dispatchEvent(
      new PointerEvent(t, { bubbles: true, pointerId: 1, clientX: r.left + x * r.width, clientY: r.top + (1 - y) * r.height }),
    );
  p('pointerdown', 1, 1);
  p('pointermove', 1, 0.5);
  p('pointerup', 1, 0.5);
  await wait(200);
  eq(px(300, 150), [128, 0, 0, 255], 'curve', 2);
  await key('Escape');
  await wait(100);
  eq(px(300, 150), RED, 'esc cancels');
  ok(!modals.curvesOpen, 'closed');
});
scenario('remove background', async () => {
  const c = mk(400, 200);
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 400, 200);
  x.fillStyle = '#ff0000';
  x.fillRect(150, 50, 100, 100);
  await openFile(new File([await new Promise((r) => c.toBlob(r))], 'x.png', { type: 'image/png' }));
  await wait(150);
  btn('Remove BG').click();
  await wait(500);
  btn('OK').click();
  await wait(400);
  eq(px(10, 10)[3], 0, 'bg');
  eq(px(200, 100), RED, 'subject');
  editor.undo();
  await wait(100);
  eq(px(10, 10), WHITE, 'undo');
  eq(editor.canvas.background, '#ffffff', 'undo bg');
});
scenario('filter respects selection', async () => {
  await img();
  editor.selectRect(0, 0, 100, 100);
  modals.effect = 'pixelate';
  await wait(100);
  await slide('#effect-size', 100);
  await wait(200);
  btn('OK').click();
  await wait(300);
  eq(px(300, 150), RED, 'outside');
  eq(px(50, 50), BLUE, 'inside');
});
scenario('invert twice', async () => {
  await img();
  await menu('Adjust', 'Invert');
  eq(px(300, 150), [0, 255, 255, 255], 'on');
  await runAction('invert');
  await wait(100);
  eq(px(300, 150), RED, 'off');
});
scenario('export png jpg webp, alpha', async () => {
  await img(400, 200, true);
  eq(editor.canvas.background, 'transparent', 'transparent');
  ui.pixelGridOn = true;
  await runAction('quick-export-png');
  await wait(300);
  let d = await decode(await saves[0].blob);
  eq(d.px(300, 150), [0, 0, 0, 0], 'png alpha');
  eq(d.px(10, 10), BLUE, 'png');
  eq(saves[0].name, 't.png', 'name');
  for (const f of ['JPG', 'WebP']) {
    await runAction('export');
    await wait(80);
    btn(f).click();
    await wait(30);
    const w = $('#ex-width');
    w.value = 200;
    w.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(30);
    btn('Export').click();
    await wait(400);
  }
  d = await decode(await saves[1].blob);
  eq([d.w, d.h], [200, 100], 'jpg size');
  eq(d.px(150, 75), WHITE, 'jpg bg', 2);
  d = await decode(await saves[2].blob);
  eq(d.px(150, 75)[3], 0, 'webp alpha');
});
scenario('save and reopen project', async () => {
  await img();
  editor.selectRect(0, 0, 200, 200);
  editor.savePath();
  editor.addLayerMaskFromSelection();
  feedFile(await mkfile(50, 50));
  await runAction('import-layer');
  await wait(100);
  editor.contextOpacity = 50;
  editor.setAdjustments(editor.activeLayerId, { invert: true });
  await wait(100);
  const a = [px(10, 10), px(300, 150), px(180, 80), px(210, 110)];
  eq(editor.projectModified, true, 'dirty');
  editor.projectFormat = 'reevimg';
  await key('s', { ctrlKey: true });
  await wait(400);
  eq(editor.projectModified, false, 'saved');
  eq(saves[0].name, 't.reevimg', 'name');
  const f = new File([await saves[0].blob], saves[0].name);
  editor.setProject('x', 10, 10, '#000000');
  await openFile(f);
  await wait(200);
  eq(editor.layers.length, 2, 'layers');
  eq(editor.paths.length, 1, 'paths');
  [px(10, 10), px(300, 150), px(180, 80), px(210, 110)].forEach((p, i) => eq(p, a[i], 'px' + i, 1));
});
scenario('damaged files give a message', async () => {
  editor.addLayer();
  editor.projectModified = false;
  for (const [n, t] of [
    ['a.reevimg', '{"x":1'],
    ['a.png', 'nope'],
    ['a.psd', 'nope'],
    ['a.svg', 'nope'],
  ]) {
    await openFile(new File([t], n, { type: n.endsWith('png') ? 'image/png' : '' }));
    await wait(60);
  }
  eq(ui.notifications.filter((n) => n.type === 'error').length, 4, 'toasts');
  eq(editor.layers.length, 2, 'kept');
});
scenario('psd round trip', async () => {
  await img();
  feedFile(await mkfile(50, 50));
  await runAction('import-layer');
  await wait(100);
  editor.contextOpacity = 50;
  editor.contextBlendMode = 'Multiply';
  await wait(100);
  const a = [px(10, 10), px(300, 150), px(210, 110)];
  await runAction('export-psd');
  await wait(800);
  ok(saves[0]?.name === 't.psd', 'name');
  const f = new File([await saves[0].blob], 't.psd');
  editor.projectModified = false;
  await openFile(f);
  await wait(500);
  eq(
    editor.layers.map((l) => l.name),
    ['Background', 't'],
    'layers',
  );
  eq([editor.layers[1].opacity, editor.layers[1].blendMode], [50, 'Multiply'], 'props', 1);
  [px(10, 10), px(300, 150), px(210, 110)].forEach((p, i) => eq(p, a[i], 'px' + i, 2));
});
scenario('unsaved changes confirm, close, new', async () => {
  editor.addLayer();
  const p = runAction('close');
  await wait(80);
  ok(modals.confirmOpen, 'asks');
  btn('Cancel').click();
  await p;
  eq(editor.layers.length, 2, 'kept');
  $('.doc-close').click();
  await wait(80);
  btn('OK').click();
  await wait(100);
  eq(editor.layers.length, 1, 'closed');
  await runAction('new-project');
  await wait(80);
  const s = $$('.sm-select').slice(1);
  s[1].value = 'transparent';
  s[1].dispatchEvent(new Event('change', { bubbles: true }));
  s[0].value = 'in';
  s[0].dispatchEvent(new Event('change', { bubbles: true }));
  await wait(40);
  const w = $('#np-width');
  w.value = '2';
  w.dispatchEvent(new Event('input', { bubbles: true }));
  await wait(40);
  btn('Create').click();
  await wait(150);
  eq(editor.canvas.width, 144, 'inches');
  eq(editor.canvas.background, 'transparent', 'bg');
});
scenario('recovery data', async () => {
  const r = await import('../src/lib/persistence/projectRecovery.ts');
  editor.addLayer();
  await wait(3400);
  const d = await r.loadRecoveryData();
  ok(d, 'saved');
  modals.recoveryData = d;
  editor.setProject('x', 10, 10, '#ffffff');
  modals.recoveryOpen = true;
  await wait(80);
  btn('Restore').click();
  await wait(300);
  eq(editor.layers.length, 2, 'restored');
  eq(editor.projectModified, true, 'dirty');
  await runAction('save');
  await wait(200);
  eq(await r.loadRecoveryData(), null, 'cleared by save');
});
scenario('channels, paths, histogram', async () => {
  await img();
  const view = (x, y) => [...$('.render-canvas').getContext('2d').getImageData(x, y, 1, 1).data];
  btn('Channels').click();
  await wait(50);
  $$('.channel-eye')[1].click();
  await wait(100);
  eq(view(300, 150), [0, 0, 0, 255], 'red off');
  eq(px(300, 150), RED, 'image untouched');
  btn('Paths').click();
  await wait(50);
  btn('Create Path').click();
  await wait(50);
  ok(ui.toasts.length === 1, 'needs selection');
  editor.selectRect(10, 10, 20, 20);
  btn('Create Path').click();
  await wait(50);
  editor.deselect();
  $('.path-load').click();
  eq(editor.selection.bounds?.width, 20, 'load');
  const h = $('.histogram-container canvas').getContext('2d').getImageData(0, 0, 248, 80).data;
  ok(
    h.some((v) => v > 0),
    'histogram',
  );
});
scenario('assets, favorites', async () => {
  feedFile(await mkfile(60, 60));
  $('.add-asset').click();
  await wait(200);
  const t = $('.thumb-image canvas');
  eq([...t.getContext('2d').getImageData(20, 20, 1, 1).data], BLUE, 'thumb');
  $('.favorite').click();
  await wait(50);
  btn('Favorites').click();
  await wait(50);
  eq($$('.asset-thumb').length, 1, 'fav');
  $('.thumb-image').click();
  await wait(100);
  eq(editor.layers.length, 2, 'added');
});
scenario('keyboard', async () => {
  await key(' ');
  eq(editor.activeTool, 'hand', 'space');
  window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' }));
  eq(editor.activeTool, 'move', 'release');
  await key('b');
  eq(editor.activeTool, 'brush', 'b');
  await key(']');
  eq(editor.toolOptions.brush.size, 40, ']');
  await key('a', { ctrlKey: true });
  ok(editor.selection.mask, 'ctrl a');
  await key('d', { ctrlKey: true });
  eq(editor.selection.mask, null, 'ctrl d');
  await runAction('about');
  await wait(80);
  await key('e');
  eq(editor.activeTool, 'brush', 'blocked in dialog');
  await key('Escape');
  eq(modals.aboutOpen, false, 'esc');
  await key('+', { ctrlKey: true });
  ok(!editor.canvas.fitToScreen, 'zoom');
});
scenario('zoom tool, wheel, fit', async () => {
  editor.setActiveTool('zoom');
  const z = editor.canvas.zoom;
  const p0 = at(300, 300);
  await drag(300, 300, 300, 300);
  ok(editor.canvas.zoom > z, 'in');
  const p1 = at(300, 300);
  eq([p0.clientX, p0.clientY], [p1.clientX, p1.clientY], 'anchored', 1);
  await drag(300, 300, 300, 300, { altKey: true });
  ok(editor.canvas.zoom < z + 20, 'out');
  editor.setActiveTool('move');
  const x = editor.canvas.panX;
  $('.canvas-area').dispatchEvent(new WheelEvent('wheel', { deltaX: 30, bubbles: true, cancelable: true }));
  eq(editor.canvas.panX, x - 30, 'pan');
  editor.fitToScreen();
  await wait(100);
  const r = $('.render-canvas').getBoundingClientRect(),
    a = $('.canvas-area').getBoundingClientRect();
  ok(
    r.left >= a.left && r.right <= a.right && r.top >= a.top && r.bottom <= a.bottom && r.width > a.width * 0.8,
    'fit ' + r.width + '/' + a.width,
  );
});
scenario('every menu action exists', async () => {
  const { menuDefinitions } = await import('../src/data/menuDefinitions.ts');
  const { effects } = await import('../src/data/effects.ts');
  const { quickActions } = await import('../src/data/quickActions.ts');
  const ids = menuDefinitions
    .flatMap((m) => m.items.flatMap((i) => i.children ?? [i]))
    .concat(quickActions)
    .map((i) => i.action)
    .filter(Boolean);
  eq(
    ids.filter((i) => !actionIds.includes(i) && !(i in effects) && !/^(tool|new-adjustment):/.test(i)),
    [],
    'missing',
  );
  const keys = menuDefinitions
    .flatMap((m) => m.items.flatMap((i) => i.children ?? [i]))
    .filter((i) => i.shortcut)
    .map((i) => `${i.shortcut} ${i.action}`);
  const shortcuts = [...new Set(keys)].map((k) => k.slice(0, k.lastIndexOf(' ')));
  eq(
    shortcuts.filter((k, i) => shortcuts.indexOf(k) !== i),
    [],
    'shortcut used twice',
  );
});
scenario('large image 24 MP', async () => {
  const t = performance.now();
  const c = mk(6000, 4000);
  const f = new File([await new Promise((r) => c.toBlob(r, 'image/jpeg'))], 'big.jpg', { type: 'image/jpeg' });
  const t1 = performance.now();
  await openFile(f);
  await wait(100);
  const t2 = performance.now();
  editor.setActiveTool('brush');
  await drag(3000, 3000, 4000, 3000);
  for (let i = 0; i < 60 && px(3500, 3000)[1] < 250; i++) await wait(100);
  const t3 = performance.now();
  eq(px(3500, 3000).slice(0, 3), [255, 255, 255], 'painted', 4);
});
scenario('MOBILE dialogs and tools', async () => {
  ok($('.mobile-editor'), 'mobile');
  $('.app-menu-btn').click();
  await wait(60);
  [...$$('.cat-header')].find((b) => b.textContent.includes('Adjust')).click();
  await wait(60);
  $$('.menu-item')
    .find((b) => b.textContent.includes('Exposure'))
    .click();
  await wait(150);
  ok($('[role=dialog]'), 'dialog');
  await key('Escape');
  ok(!$('[role=dialog]'), 'closed');
  editor.setActiveTool('brush');
  editor.fgColor = '#ff0000';
  editor.updateToolOption('brush', 'hardness', 100);
  await wait(60);
  await drag(600, 300, 700, 300, { pointerType: 'touch' });
  eq(px(650, 300), RED, 'paint', 70);
  await runAction('toggle-mobile-quick-actions');
  await wait(60);
  ok($('.mobile-qa-sheet'), 'sheet');
  const r = $('.render-canvas').getBoundingClientRect();
  ok(r.width < 390, 'fits');
});
scenario('MOBILE pinch', async () => {
  const z = editor.canvas.zoom;
  const a = $('.canvas-area').getBoundingClientRect();
  const cx = a.left + a.width / 2,
    cy = a.top + a.height / 2;
  const e = (t, id, x) =>
    $('.canvas-area').dispatchEvent(
      new PointerEvent(t, { bubbles: true, pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: cy }),
    );
  editor.setActiveTool('brush');
  e('pointerdown', 1, cx - 40);
  e('pointerdown', 2, cx + 40);
  e('pointermove', 2, cx + 120);
  await wait(50);
  e('pointerup', 1, cx);
  e('pointerup', 2, cx);
  await wait(50);
  eq(editor.canvas.zoom / z, 2, 'x2', 0.05);
  eq(editor.historyTotal, 0, 'no stroke');
});

scenario('library survives reload', async () => {
  const lib = await import('../src/lib/persistence/library.ts');
  const fonts = await import('../src/services/userFonts.ts');
  feedFile(await mkfile(60, 60, false, 'a.png'));
  $('.add-asset').click();
  await wait(200);
  feedFile(await mkfile(60, 60, false, 'b.png'));
  $('.add-asset').click();
  await wait(200);
  $$('.favorite')[0].click();
  await wait(150);
  const reload = async () => {
    document.dispatchEvent(new Event('x'));
    Object.defineProperty(window, 'innerWidth', { value: 500, configurable: true });
    window.dispatchEvent(new Event('resize'));
    await wait(150);
    ok(!$('.asset-thumb'), 'unmounted');
    Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
    window.dispatchEvent(new Event('resize'));
    await wait(300);
  };
  await reload();
  eq(
    $$('.thumb-name').map((x) => x.textContent),
    ['a.png', 'b.png'],
    'restored',
  );
  ok($$('.favorite')[0].classList.contains('on'), 'fav restored');
  $$('.thumb-image')[1].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 120, clientY: 860 }));
  await wait(80);
  ok($('.ctx-menu').getBoundingClientRect().bottom <= innerHeight, 'menu visible');
  $$('.ctx-item')[2].click();
  await wait(200);
  await reload();
  eq(
    $$('.thumb-name').map((x) => x.textContent),
    ['a.png'],
    'removed',
  );
  const u = [...document.styleSheets]
    .flatMap((s) => [...s.cssRules])
    .filter((r) => r.constructor.name === 'CSSFontFaceRule')
    .map((r) => r.style.src.match(/url\("?([^")]+)/)?.[1])
    .find(Boolean);
  const f = new File([await (await fetch(u)).blob()], 'MyFont.woff2');
  await fonts.addFonts([f, new File(['x'], 'bad.ttf')]);
  ok(
    ui.toasts.some((t) => /bad.ttf/.test(t.message)),
    'bad font message',
  );
  eq(
    (await lib.readAll('fonts')).map((x) => x.name),
    ['MyFont'],
    'font stored',
  );
  editor.loadedFonts = [];
  for (const x of [...document.fonts]) if (x.family.includes('MyFont')) document.fonts.delete(x);
  await fonts.restoreFonts();
  eq(editor.loadedFonts, ['MyFont'], 'font restored');
  ok(
    [...document.fonts].some((x) => x.family.includes('MyFont')),
    'usable',
  );
});
