// @ts-nocheck: the scenarios reach into the page freely
/** Editable text, groups, adjustment layers, clipping, retouching and the shortcuts known from Photoshop. */
import { readImage } from '../src/services/fileService';
import { editor } from '../src/stores/editor.svelte';
import { modals } from '../src/stores/modals.svelte';
import { ui } from '../src/stores/ui.svelte';
import { openFile, runAction } from '../src/services/actions';
import { adjustCanvas } from '../src/lib/rendering/adjust';
import {
  $,
  $$,
  BLUE,
  GREEN,
  RED,
  WHITE,
  at,
  btn,
  click,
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
  toFile,
  wait,
} from './page';

const BLACK = [0, 0, 0, 255];
const addPicture = async (w = 100, h = 100) => {
  feedFile(await mkfile(w, h));
  await runAction('import-layer');
  await wait(200);
  return editor.activeLayerId;
};
const type = async (text) => {
  const t = $('.text-input');
  t.value = text;
  t.dispatchEvent(new Event('input', { bubbles: true }));
  await wait(50);
  t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  await wait(150);
};
const writeText = async (text, x = 200, y = 200) => {
  editor.setActiveTool('text');
  editor.updateToolOption('text', 'color', '#000000');
  editor.updateToolOption('text', 'fontSize', 72);
  await click(x, y);
  await type(text);
};
const reopen = async () => {
  editor.projectFormat = 'reevimg';
  await runAction('save');
  await wait(400);
  const file = new File([await saves.at(-1).blob], saves.at(-1).name);
  editor.setProject('x', 10, 10, '#000000');
  await openFile(file);
  await wait(300);
};
const row = (name) => $$('.layer-item').find((r) => r.querySelector('.layer-name')?.textContent === name);

/** Mean difference of two pictures, 0..255. */
function difference(a: HTMLCanvasElement, b: HTMLCanvasElement): number {
  const [p, q] = [a, b].map((c) => {
    const flat = mk(a.width, a.height),
      x = flat.getContext('2d');
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, flat.width, flat.height);
    x.drawImage(c, 0, 0);
    return x.getImageData(0, 0, flat.width, flat.height).data;
  });
  return p.reduce((sum, v, i) => sum + Math.abs(v - q[i]), 0) / p.length;
}
async function picture(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const c = mk(image.width, image.height);
  c.getContext('2d').clearRect(0, 0, c.width, c.height);
  c.getContext('2d').drawImage(image, 0, 0);
  return c;
}

scenario('text stays editable', async () => {
  await writeText('Hello');
  const id = editor.activeLayerId;
  const before = editor.contentRect(id);
  editor.setActiveTool('move');
  $('.canvas-area').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, ...at(250, 240) }));
  await wait(150);
  eq($('.text-input')?.value, 'Hello', 'opens with the text');
  eq(editor.activeTool, 'text', 'tool');
  const r = $('.text-input').getBoundingClientRect(),
    p = at(200, 200);
  eq([r.left, r.top], [p.clientX, p.clientY], 'field over the text', 2);
  await type('Hello world');
  eq(editor.layers.length, 2, 'no extra layer');
  eq(editor.activeLayer.name, 'Hello world', 'name follows');
  const after = editor.contentRect(id);
  ok(after.width > before.width * 1.5, 'longer');
  eq([after.x, after.y], [before.x, before.y], 'same place', 1);
  editor.setTextStyle('color', '#ff0000');
  await wait(100);
  const d = editor.getLayerCanvas(id).getContext('2d').getImageData(0, 0, 200, 80).data;
  ok(
    d.some((v, i) => i % 4 === 0 && v === 255 && d[i + 3] === 255),
    'recoloured',
  );
  editor.undo();
  editor.undo();
  eq(editor.activeLayer.text.content, 'Hello', 'undo');
});

scenario('text survives rotation, scaling and saving', async () => {
  await writeText('Hello');
  await runAction('rotate-right');
  await wait(100);
  const id = editor.activeLayerId;
  let b = editor.contentRect(id);
  ok(b.height > b.width * 1.5, 'stands upright');
  const place = { ...b };
  await reopen();
  eq(editor.layers[1].text.content, 'Hello', 'text saved');
  b = editor.contentRect(editor.layers[1].id);
  eq([b.x, b.y, b.width, b.height], [place.x, place.y, place.width, place.height], 'same after opening', 1);
  editor.selectLayer(editor.layers[1].id);
  await runAction('edit-layer');
  await wait(150);
  await type('Hello!');
  b = editor.contentRect(editor.layers[1].id);
  ok(b.height > place.height && Math.abs(b.width - place.width) < 12, 'still rotated ' + JSON.stringify(b));
  await runAction('rasterize');
  eq(editor.activeLayer.text, undefined, 'rasterized');
});

scenario('new text does not touch the active text layer', async () => {
  await writeText('One', 100, 100);
  const first = editor.layers[1];
  await click(600, 400);
  editor.setTextStyle('fontSize', 120);
  eq(editor.layers[1].text.style.fontSize, 72, 'first keeps its size');
  await type('Two');
  eq(editor.layers.length, 3, 'second layer');
  eq([editor.layers[1].id, editor.layers[1].text.style.fontSize, editor.layers[2].text.style.fontSize], [first.id, 72, 120], 'sizes');
  await click(620, 440);
  eq($('.text-input')?.value, 'Two', 'click opens existing text');
  await key('Escape');
  eq([$('.text-input'), editor.hiddenLayerId, editor.layers.length], [null, null, 3], 'cancelled');
});

scenario('text alignment', async () => {
  await writeText('i');
  await runAction('edit-layer');
  await wait(150);
  const t = $('.text-input');
  t.value = 'wwwwww\ni';
  t.dispatchEvent(new Event('input', { bubbles: true }));
  t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  await wait(150);
  const lowerLine = () => {
    const c = editor.getLayerCanvas(editor.activeLayerId),
      y = Math.round(c.height * 0.62);
    const d = c.getContext('2d').getImageData(0, y, c.width, 10).data;
    for (let x = 0; x < c.width; x++) if (d[x * 4 + 3] > 100) return x / c.width;
    return -1;
  };
  const left = lowerLine();
  $('[title="Center Text"]').click();
  await wait(100);
  const center = lowerLine();
  $('[title="Align Text Right"]').click();
  await wait(100);
  ok(left < center && center < lowerLine(), `positions ${left} ${center} ${lowerLine()}`);
});

scenario('groups', async () => {
  const a = await addPicture();
  const b = await addPicture(50, 50);
  row('Background').dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await wait(50);
  $$('.layer-item')[0].click();
  await wait(50);
  $$('.layer-item')[1].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
  await wait(50);
  eq(editor.selectedIds.length, 2, 'two selected');
  await key('g', { ctrlKey: true });
  const group = editor.activeLayer;
  eq([group.type, editor.layers.filter((l) => l.parent === group.id).length], ['group', 2], 'grouped');
  eq(
    editor.layers.map((l) => l.id),
    ['background', a, b, group.id],
    'order',
  );
  await wait(100);
  eq(px(600, 390), RED, 'group shown');
  editor.contextOpacity = 50;
  await wait(100);
  eq(px(600, 390), [255, 128, 128, 255], 'group opacity', 2);
  eq(px(630, 350), [128, 128, 255, 255], 'overlap is not see-through', 2);
  editor.undo();
  editor.setActiveTool('move');
  await drag(600, 390, 700, 390);
  await wait(50);
  eq(editor.contentRect(group.id).x, 690, 'moves together', 2);
  editor.toggleLayerVisibility(group.id);
  await wait(100);
  eq(px(700, 390), WHITE, 'hidden');
  editor.toggleLayerVisibility(group.id);
  editor.selectLayer(group.id);
  editor.duplicateLayer(group.id);
  eq([editor.layers.length, editor.layers.filter((l) => l.type === 'group').length], [7, 2], 'duplicated with contents');
  editor.undo();
  $('.fold-btn').click();
  await wait(50);
  eq($$('.layer-item').length, 2, 'folded');
  $('.fold-btn').click();
  await reopen();
  eq(
    editor.layers.map((l) => !!l.parent),
    [false, true, true, false],
    'saved',
  );
  editor.selectLayer(editor.layers[3].id);
  await key('E', { ctrlKey: true });
  await wait(100);
  eq([editor.layers.length, editor.activeLayer.type], [2, 'image'], 'merged');
  eq(px(700, 390), RED, 'merged pixels');
  editor.undo();
  await key('g', { ctrlKey: true, shiftKey: true });
  eq(
    editor.layers.map((l) => [l.type, !!l.parent].join()),
    ['image,false', 'image,false', 'image,false'],
    'ungrouped',
  );
});

scenario('drag a layer into a group', async () => {
  await addPicture();
  await runAction('group');
  editor.selectLayer('background');
  editor.addLayer();
  await wait(100);
  const target = row('Group 1'),
    dragged = row('Layer 3') ?? $$('.layer-item').find((r) => r.classList.contains('active'));
  const id = editor.activeLayerId,
    r = target.getBoundingClientRect();
  const data = new DataTransfer();
  data.setData('text/plain', id);
  const event = (name) =>
    new DragEvent(name, { bubbles: true, cancelable: true, dataTransfer: data, clientX: r.left + 20, clientY: r.top + r.height / 2 });
  target.dispatchEvent(event('dragover'));
  await wait(30);
  ok(target.classList.contains('drop-inside'), 'marked');
  target.dispatchEvent(event('drop'));
  await wait(50);
  eq(editor.layers.find((l) => l.id === id).parent, editor.layers.find((l) => l.type === 'group').id, 'inside');
  ok(dragged, 'row');
});

scenario('adjustment layer', async () => {
  await img();
  await runAction('new-adjustment:invert');
  await wait(100);
  eq(px(300, 150), [0, 255, 255, 255], 'inverts what is below');
  eq(editor.layers.length, 2, 'own layer');
  editor.undo();
  await runAction('new-adjustment:brightness');
  await wait(150);
  ok($('[role=dialog]'), 'dialog');
  await slide('#brightness-range', -50);
  btn('Cancel').click();
  await wait(100);
  eq([editor.layers.length, editor.historyTotal], [1, 0], 'cancel leaves nothing', 1);
  editor.selectRect(200, 0, 200, 200);
  await runAction('new-adjustment:brightness');
  await wait(150);
  await slide('#brightness-range', -50);
  btn('OK').click();
  await wait(150);
  eq(px(300, 150), [128, 0, 0, 255], 'darker', 2);
  eq(px(100, 150), RED, 'selection became a mask');
  const over = await addPicture(20, 20);
  await wait(50);
  eq(px(205, 105), RED, 'layers above stay');
  editor.deleteLayer(over);
  editor.selectLayer(editor.layers[1].id);
  editor.contextOpacity = 50;
  await wait(100);
  eq(px(300, 150), [191, 0, 0, 255], 'opacity', 3);
  $$('.layer-item')[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  await wait(150);
  eq($('#brightness-range')?.value, '-50', 'reopens with its value');
  btn('Cancel').click();
  await reopen();
  eq(px(300, 150), [191, 0, 0, 255], 'saved', 3);
  editor.setActiveTool('brush');
  editor.selectLayer(editor.layers[1].id);
  await drag(50, 50, 60, 50);
  ok(
    ui.toasts.some((t) => /adjustment layer/i.test(t.message)),
    'painting explains itself',
  );
});

scenario('clipping mask', async () => {
  await addPicture(100, 100);
  editor.addLayer();
  editor.fillSelection('#00ff00');
  await wait(100);
  eq(px(10, 10), GREEN, 'covers everything');
  await key('g', { ctrlKey: true, altKey: true, code: 'KeyG' });
  await wait(100);
  eq(editor.activeLayer.clipped, true, 'clipped');
  eq([px(10, 10), px(640, 360)].flat(), [WHITE, GREEN].flat(), 'only inside the layer below');
  await runAction('clipping-mask');
  await wait(100);
  eq(px(10, 10), GREEN, 'released');
});

scenario('magic wand options', async () => {
  const c = mk(300, 100, true),
    x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 300, 100);
  x.fillStyle = '#ff0000';
  x.fillRect(0, 0, 50, 100);
  x.fillRect(250, 0, 50, 100);
  x.fillStyle = '#e00000';
  x.fillRect(50, 0, 50, 100);
  await openFile(await toFile(c));
  await wait(150);
  editor.setActiveTool('magic-wand');
  await wait(50);
  await click(20, 50);
  await wait(200);
  let b = editor.selection.bounds;
  eq([b.x, b.width], [0, 100], 'tolerance 32');
  await slide('#magic-wand-tolerance', 5);
  await key('d', { ctrlKey: true });
  await click(20, 50);
  await wait(200);
  b = editor.selection.bounds;
  eq([b.x, b.width], [0, 50], 'tolerance 5');
  const contiguous = $$('.ctx-check input')[0];
  contiguous.click();
  await click(20, 50);
  await wait(200);
  b = editor.selection.bounds;
  eq([b.x, b.width], [0, 300], 'similar colours anywhere');
  editor.addLayer();
  $$('.ctx-check input')[1].click();
  editor.deselect();
  await click(20, 50);
  await wait(200);
  b = editor.selection.bounds;
  eq([b.x, b.width], [0, 300], 'empty layer is one area');
  const m = editor.selection.mask.getContext('2d').getImageData(150, 50, 1, 1).data[3];
  eq(m, 255, 'and has no hole');
});

scenario('polygonal lasso', async () => {
  editor.setActiveTool('lasso');
  await wait(50);
  const s = $('[aria-label="Lasso type"]');
  s.value = 'polygon';
  s.dispatchEvent(new Event('change', { bubbles: true }));
  for (const p of [
    [100, 100],
    [300, 100],
    [300, 300],
  ])
    await click(...p);
  eq(editor.selection.mask, null, 'open');
  await key('Enter');
  let b = editor.selection.bounds;
  eq([b.x, b.y, b.width, b.height], [100, 100, 200, 200], 'enter closes', 2);
  editor.deselect();
  for (const p of [
    [100, 100],
    [300, 100],
    [300, 300],
    [100, 300],
    [101, 101],
  ])
    await click(...p);
  b = editor.selection.bounds;
  eq([b?.width, b?.height], [200, 200], 'first point closes', 2);
  editor.deselect();
  await click(100, 100);
  await click(200, 100);
  await key('Escape');
  await key('Enter');
  eq(editor.selection.mask, null, 'escape cancels');
});

scenario('selection keys and moving the outline', async () => {
  await img();
  editor.setActiveTool('marquee');
  await drag(20, 20, 60, 60);
  await drag(100, 20, 140, 60, { shiftKey: true });
  let b = editor.selection.bounds;
  eq([b.x, b.width], [20, 120], 'shift adds', 2);
  await drag(15, 15, 70, 70, { altKey: true });
  b = editor.selection.bounds;
  eq([b.x, b.width], [100, 40], 'alt subtracts', 2);
  await drag(120, 40, 170, 90);
  b = editor.selection.bounds;
  eq([b.x, b.y, b.width], [150, 70, 40], 'dragging inside moves it', 2);
  eq(px(160, 80), BLUE, 'pixels stay');
  await click(10, 10);
  eq(editor.selection.mask, null, 'click clears');
  eq(editor.effectiveSelectionMode, 'replace', 'mode restored');
});

scenario('paint bucket and fill', async () => {
  await img();
  editor.setActiveTool('bucket');
  editor.fgColor = '#00ff00';
  await click(300, 150);
  await wait(250);
  eq([px(300, 150), px(10, 10)].flat(), [GREEN, BLUE].flat(), 'fills one area');
  editor.undo();
  await wait(80);
  eq(px(300, 150), RED, 'undo');
  editor.selectRect(0, 0, 50, 50);
  await key('Delete', { altKey: true });
  eq([px(20, 20), px(80, 20)].flat(), [GREEN, BLUE].flat(), 'alt+delete');
  editor.bgColor = '#000000';
  await key('Backspace', { ctrlKey: true });
  eq(px(20, 20), BLACK, 'ctrl+backspace');
});

scenario('gradient', async () => {
  await img();
  editor.fgColor = '#000000';
  editor.bgColor = '#ffffff';
  await key('g');
  eq(editor.activeTool, 'gradient', 'key');
  await drag(0, 100, 400, 100);
  eq([px(1, 100)[0], px(200, 100)[0], px(398, 100)[0]], [0, 128, 255], 'linear', 4);
  editor.undo();
  editor.updateToolOption('gradient', 'fill', 'fg-transparent');
  editor.updateToolOption('gradient', 'type', 'radial');
  await drag(300, 100, 350, 100);
  eq([px(300, 100)[0], px(380, 100)[0]], [0, 255], 'radial to transparent', 6);
  editor.undo();
  editor.addLayerMaskRevealAll();
  editor.startMaskEditing('background');
  await drag(0, 150, 400, 150);
  editor.updateToolOption('gradient', 'type', 'linear');
  await drag(0, 150, 400, 150);
  await wait(50);
  eq(px(200, 150), [255, 128, 128, 255], 'fades a layer through its mask', 4);
});

scenario('healing brush adapts colour, clone copies it', async () => {
  // Same stripes on both sides, but the right half is much brighter and has a black spot.
  const c = mk(400, 200, true),
    x = c.getContext('2d');
  for (let i = 0; i < 400; i++) {
    const v = (i < 200 ? 60 : 180) + (i % 10 < 5 ? 10 : -10);
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(i, 0, 1, 200);
  }
  x.fillStyle = '#000000';
  x.fillRect(295, 95, 10, 10);
  await openFile(await toFile(c));
  await wait(150);
  for (const [k, v] of [
    ['size', 30],
    ['hardness', 100],
    ['flow', 100],
    ['opacity', 100],
  ])
    editor.updateToolOption('brush', k, v);
  await key('s');
  await click(100, 100, { altKey: true });
  await click(300, 100);
  ok(px(300, 100)[0] < 80, 'clone copies the dark colour ' + px(300, 100));
  editor.undo();
  await key('j');
  await click(100, 100, { altKey: true });
  await click(300, 100);
  await wait(500);
  for (const at of [292, 297, 302, 307]) eq(px(at, 100)[0], 180 + (at % 10 < 5 ? 10 : -10), 'healed ' + at, 6);
  editor.undo();
  await wait(80);
  eq(px(300, 100), BLACK, 'undo');
  editor.redo();
  await wait(80);
  ok(px(300, 100)[0] > 160, 'redo keeps the healed pixels');
});

scenario('clone aligned', async () => {
  await img(400, 400);
  editor.updateToolOption('brush', 'flow', 100);
  editor.updateToolOption('brush', 'hardness', 100);
  editor.updateToolOption('brush', 'size', 10);
  await key('s');
  await click(50, 50, { altKey: true });
  await click(250, 250);
  await click(350, 350);
  await wait(50);
  eq(px(350, 350), BLUE, 'aligned samples 150,150', 4);
  await click(390, 390);
  $('.ctx-check input').click();
  await click(100, 350);
  eq(px(100, 350), BLUE, 'not aligned starts at the source again', 4);
});

const filterScenario = (id, field, check) => async () => {
  await img();
  await runAction(id);
  await wait(100);
  await slide(field, 100);
  await wait(300);
  ok(check(px(300, 150)), 'colour ' + px(300, 150));
  btn('OK').click();
  await wait(400);
  eq(editor.historyTotal, 1, 'one step');
  editor.undo();
  await wait(80);
  eq(px(300, 150), RED, 'undo');
};
scenario(
  'sepia',
  filterScenario('sepia', '#effect-strength', (c) => c[0] > c[1] && c[1] > c[2]),
);
scenario(
  'vintage',
  filterScenario('vintage', '#effect-vignette', (c) => c[0] < 255 && c[1] > 0),
);

scenario('photoshop shortcuts', async () => {
  await img();
  editor.selectRect(0, 0, 50, 50);
  await key('j', { ctrlKey: true });
  let b = editor.contentRect(editor.activeLayerId);
  eq([editor.layers.length, b.x, b.y, b.width], [2, 0, 0, 50], 'layer via copy');
  editor.fgColor = '#123456';
  editor.bgColor = '#abcdef';
  await key('x');
  eq([editor.fgColor, editor.bgColor], ['#abcdef', '#123456'], 'swap');
  await key('d');
  eq([editor.fgColor, editor.bgColor], ['#000000', '#ffffff'], 'default colours');
  await key('5');
  eq(editor.contextOpacity, 50, 'layer opacity');
  await key('b');
  await key('3');
  eq([editor.toolOptions.brush.opacity, editor.contextOpacity], [30, 50], 'brush opacity');
  const id = editor.activeLayerId;
  await key('[', { ctrlKey: true });
  eq(editor.layers[0].id, id, 'send backward');
  await key(']', { ctrlKey: true });
  eq(editor.layers[1].id, id, 'bring forward');
  await key('e', { ctrlKey: true });
  eq(editor.layers.length, 1, 'merge down');
  editor.selectRect(0, 0, 100, 200);
  await key('I', { ctrlKey: true, shiftKey: true });
  eq(editor.selection.bounds.x, 100, 'inverse');
  await key('l', { ctrlKey: true });
  ok(modals.levelsOpen, 'levels');
  btn('Cancel').click();
  await wait(50);
  await key('Ś', { ctrlKey: true, altKey: true, shiftKey: true, code: 'KeyS' });
  ok(modals.exportOpen, 'export, also on a Polish keyboard');
});

scenario('paste a picture from another program', async () => {
  editor.clipboardFresh = false;
  const data = new DataTransfer();
  data.items.add(await mkfile(80, 40));
  const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
  // Firefox ignores data given to the constructor.
  Object.defineProperty(event, 'clipboardData', { value: data });
  window.dispatchEvent(event);
  await wait(300);
  eq(editor.layers.length, 2, 'layer');
  eq(editor.contentRect(editor.activeLayerId).width, 80, 'size');
});

scenario('rename in place, move a copy', async () => {
  const id = await addPicture();
  $('.layer-item.active .layer-name').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  await wait(50);
  const i = $('.name-input');
  ok(document.activeElement === i, 'focus');
  i.value = 'Logo';
  await key('Enter');
  eq(editor.activeLayer.name, 'Logo', 'renamed');
  $('.layer-item.active .layer-name').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  await wait(50);
  $('.name-input').value = 'Nope';
  await key('Escape');
  eq([editor.activeLayer.name, $('.name-input')], ['Logo', null], 'escape');
  await drag(640, 360, 840, 360, { altKey: true });
  eq(editor.layers.length, 3, 'copy');
  eq([editor.contentRect(id).x, editor.contentRect(editor.activeLayerId).x], [590, 790], 'only the copy moved', 2);
  eq([...$('.layer-item.active canvas').getContext('2d').getImageData(18, 13, 1, 1).data].slice(0, 3).join() !== '', true, 'thumbnail');
});

scenario('psd keeps groups, adjustments, clipping and masks', async () => {
  await img();
  await addPicture(100, 100);
  await runAction('group');
  editor.contextOpacity = 60;
  editor.selectLayer('background');
  editor.selectRect(200, 0, 200, 200);
  editor.addAdjustmentLayer('levels', 'Levels');
  editor.setAdjustments(editor.activeLayerId, { levels: { inputBlack: 20, inputMid: 90, inputWhite: 220 }, brightness: -30 });
  await wait(150);
  const points = [
      [10, 10],
      [300, 150],
      [180, 80],
      [230, 130],
    ],
    seen = points.map((p) => px(...p));
  await runAction('export-psd');
  await wait(800);
  editor.projectModified = false;
  await openFile(new File([await saves.at(-1).blob], 't.psd'));
  await wait(500);
  eq(
    editor.layers.map((l) => l.type),
    ['image', 'adjustment', 'adjustment', 'image', 'group'],
    'layers',
  );
  eq(editor.layers.at(-1).opacity, 60, 'group opacity');
  eq(
    editor.layers.slice(1, 3).map((l) => l.adjustmentKind),
    ['exposure', 'levels'],
    'kinds',
  );
  points.forEach((p, i) => eq(px(...p), seen[i], 'px ' + p, 3));
});

scenario('psd import tells what is missing', async () => {
  const { writePsd } = await import('ag-psd');
  const psd = writePsd({
    width: 40,
    height: 40,
    children: [
      {
        name: 'Picture',
        canvas: mk(40, 40),
        left: 0,
        top: 0,
        knockout: true,
        effects: {
          stroke: [
            { enabled: true, size: { units: 'Pixels', value: 3 }, color: { r: 0, g: 255, b: 0 }, position: 'inside', fillType: 'color', opacity: 1 },
          ],
        },
      },
      { name: 'Poster', adjustment: { type: 'posterize', levels: 2 } },
    ],
  });
  const opening = openFile(new File([psd], 'x.psd'));
  await wait(600);
  const text = $('[role=dialog]')?.textContent ?? '';
  ok(/knockout/.test(text), 'message: ' + text);
  btn('OK')?.click();
  await opening;
  eq(
    editor.layers.map((l) => `${l.name} ${l.type}`),
    ['Picture image', 'Poster adjustment'],
    'layers',
  );
  eq(px(1, 20), GREEN, 'stroke imported');
});

scenario('psd is the default project format', async () => {
  await img();
  editor.setAdjustments('background', { brightness: -50 });
  await wait(100);
  eq(px(300, 150), [128, 0, 0, 255], 'darker', 2);
  editor.setText(null, { content: 'Hello', style: { ...editor.toolOptions.text, color: '#0000ff', fontSize: 60, fontFamily: 'Inter' }, width: 0 }, new DOMMatrix([1, 0, 0, 1, 20, 20]));
  editor.setLayerStyles(editor.activeLayerId, { stroke: { enabled: true, size: 4, color: '#00ff00', position: 'outside' } });
  await wait(150);
  const before = editor.mainCanvas.toDataURL();
  await runAction('save');
  await wait(700);
  eq(saves.at(-1).name, 't.psd', 'name');
  eq(editor.projectModified, false, 'saved');
  await openFile(new File([await saves.at(-1).blob], 't.psd'));
  await wait(500);
  eq([editor.canvas.background, editor.layers.length], ['#ffffff', 3], 'no extra layers');
  const text = editor.layers.at(-1);
  eq([text.text?.content, text.text?.style.fontSize, text.text?.style.fontFamily, text.styles?.stroke?.size], ['Hello', 60, 'Inter', 4], 'text and style stay editable');
  ok(before.length > 100 && difference(await picture(before), editor.mainCanvas) < 1, 'same look');
  // Drawn again from its text it must stay where it was.
  const old = editor.contentRect(text.id);
  editor.selectLayer(text.id);
  editor.setText(text.id, { ...text.text, content: 'Hello' }, new DOMMatrix(text.text.matrix).translateSelf(0, 0).preMultiplySelf?.(new DOMMatrix([1, 0, 0, 1, text.x, text.y])) ?? new DOMMatrix([1, 0, 0, 1, text.x, text.y]).multiply(new DOMMatrix(text.text.matrix)));
  await wait(100);
  const now = editor.contentRect(text.id);
  eq([now.x, now.y, now.width], [old.x, old.y, old.width], 'text position', 2);
});

scenario('photoshop blend modes', async () => {
  await img(400, 200);
  const id = await addPicture(400, 200);
  const c = mk(400, 200),
    x = c.getContext('2d');
  x.fillStyle = 'rgb(100, 150, 200)';
  x.fillRect(0, 0, 400, 200);
  editor.setLayerCanvas(id, c);
  editor.setLayerCanvas(
    'background',
    (() => {
      const b = mk(400, 200),
        y = b.getContext('2d');
      y.fillStyle = 'rgb(180, 90, 60)';
      y.fillRect(0, 0, 400, 200);
      return b;
    })(),
  );
  const expected = {
    'Linear Dodge': [255, 240, 255],
    'Linear Burn': [25, 0, 5],
    Subtract: [80, 0, 0],
    Divide: [255, 153, 77],
    'Linear Light': [125, 135, 205],
    'Pin Light': [180, 90, 145],
    'Hard Mix': [255, 0, 255],
    'Darker Color': [180, 90, 60],
    'Lighter Color': [100, 150, 200],
    'Vivid Light': [159, 109, 139],
  };
  for (const [mode, color] of Object.entries(expected)) {
    editor.contextBlendMode = mode;
    await wait(60);
    eq(px(200, 100).slice(0, 3), color, mode, 2);
  }
});

scenario('new layer styles', async () => {
  await img(400, 200);
  const id = await addPicture(100, 100);
  await runAction('layer-styles');
  await wait(100);
  const boxes = $$('.style-nav-item');
  eq(boxes.length, 9, 'all styles');
  const steps = editor.historyTotal;
  boxes.find((b) => /Gradient Overlay/.test(b.textContent)).querySelector('input').click();
  await wait(150);
  eq(px(200, 145)[0], 0, 'dark below', 20);
  eq(px(200, 55)[0], 255, 'light above', 20);
  btn('Cancel').click();
  await wait(100);
  eq([editor.historyTotal, !!editor.layers.at(-1).styles?.gradientOverlay], [steps, false], 'cancel takes it back');
  editor.setLayerStyles(id, {
    bevel: {
      enabled: true, style: 'inner', direction: 'up', depth: 300, size: 10, soften: 0, angle: 90, altitude: 30,
      highlightColor: '#ffffff', highlightOpacity: 100, shadowColor: '#000000', shadowOpacity: 100,
    },
  });
  await wait(150);
  const mid = px(180, 100),
    sum = (p) => p[0] + p[1] + p[2];
  ok(sum(px(180, 51)) > sum(mid) + 60, 'light edge ' + px(180, 51));
  ok(sum(px(180, 148)) < sum(px(180, 120)) - 60, 'dark edge ' + px(180, 148));
  editor.setLayerStyles(id, { satin: { enabled: true, angle: 0, distance: 30, size: 0, invert: false, color: '#00ff00', opacity: 100, blendMode: 'Normal' } });
  await wait(100);
  eq(px(155, 100), GREEN, 'satin');
});

scenario('export formats', async () => {
  const { exportCanvas } = await import('/src/services/exportService.ts');
  const c = mk(60, 40);
  for (const format of ['gif', 'bmp', 'tiff', 'ico', 'pdf', 'svg'] as const) {
    await exportCanvas(c, { filename: 'x', format, width: 60, height: 40, quality: 90, maintainAspect: true });
    await wait(50);
    const saved = saves.at(-1);
    const back = await readImage(new File([await saved.blob], saved.name));
    if (format === 'ico') {
      ok(back.width >= 16, 'ico size');
      continue;
    }
    // PDF pages come back larger.
    const small = mk(60, 40);
    small.getContext('2d').drawImage(back.canvas, 0, 0, 60, 40);
    if (format !== 'pdf') eq([back.width, back.height], [60, 40], format + ' size');
    ok(difference(c, small) < 6, `${format} looks different: ${difference(c, small)}`);
  }
  const clear = mk(20, 20);
  clear.getContext('2d').clearRect(0, 0, 10, 20);
  for (const format of ['gif', 'bmp', 'tiff', 'pdf'] as const) {
    await exportCanvas(clear, { filename: 'x', format, width: 20, height: 20, quality: 90, maintainAspect: true });
    await wait(50);
    const back = (await readImage(new File([await saves.at(-1).blob], 'x'))).canvas;
    eq(back.getContext('2d').getImageData(Math.floor(back.width / 5), Math.floor(back.height / 2), 1, 1).data[3], 0, format + ' transparency');
  }
});

scenario('coreldraw file', async () => {
  const file = await (await fetch('/e2e/files/lines.cdr')).blob();
  await openFile(new File([file], 'lines.cdr'));
  eq([editor.canvas.width, editor.canvas.height], [1414, 2000], 'size', 2);
  await wait(100);
  eq(px(700, 335), [0, 0, 255, 255], 'blue bar', 30);
  eq(px(700, 610), [255, 0, 0, 255], 'red bar', 40);
});

scenario('unreadable formats explain themselves', async () => {
  await openFile(new File(['%!PS-Adobe-3.0 EPSF'], 'old.ai'));
  ok(/PDF Compatible/.test(ui.toasts.at(-1)?.message), 'ai: ' + ui.toasts.at(-1)?.message);
  await openFile(new File(['nothing'], 'a.cdr'));
  ok(/CorelDRAW/.test(ui.toasts.at(-1)?.message), 'cdr: ' + ui.toasts.at(-1)?.message);
});

scenario('graphics card gives the same colours', async () => {
  const c = mk(1600, 1400),
    x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 1600, 1400);
  ['#000000', '#ff8800', '#20c060', '#4040ff', '#ffffff'].forEach((color, i) => g.addColorStop(i / 4, color));
  x.fillStyle = g;
  x.fillRect(0, 0, 1600, 1400);
  const copy = () => {
    const d = mk(1600, 1400);
    d.getContext('2d').drawImage(c, 0, 0);
    return d;
  };
  const adj = { ...editor.makeLayer('x', 'x').adjustments, brightness: 20, contrast: 15, saturation: 30, hue: 40, exposure: 0.2 };
  const a = copy(),
    b = copy();
  adjustCanvas(a, adj);
  adjustCanvas(b, adj, { fast: true, allowSoftware: true });
  const da = a.getContext('2d').getImageData(0, 0, 1600, 1400).data,
    db = b.getContext('2d').getImageData(0, 0, 1600, 1400).data;
  let sum = 0,
    max = 0;
  for (let i = 0; i < da.length; i++) {
    const d = Math.abs(da[i] - db[i]);
    sum += d;
    if (d > max) max = d;
  }
  ok(sum / da.length < 1 && max <= 12, `difference: average ${sum / da.length}, largest ${max}`);
});

scenario('MOBILE new tools and groups', async () => {
  await img();
  editor.setActiveTool('magic-wand');
  await wait(80);
  await slide('#magic-wand-tolerance', 10);
  eq(editor.toolOptions['magic-wand'].tolerance, 10, 'wand options');
  $$('.rail-tool').at(-6)?.click();
  editor.setActiveTool('gradient');
  await wait(80);
  ok($('[aria-label="Gradient type"]'), 'gradient options');
  await runAction('group');
  await wait(50);
  $$('.app-action-btn')[2].click();
  await wait(80);
  eq($$('.drawer-layer').length, 2, 'drawer');
  btn('Ungroup').click();
  await wait(80);
  eq(
    editor.layers.map((l) => l.type),
    ['image'],
    'ungrouped',
  );
  ok(document.documentElement.scrollWidth <= innerWidth, 'no overflow');
});
