import { describe, expect, it } from 'vitest';
import type { Layer } from '../../types/editor';
import { arrange, isShown, outermost, panelRows, place, withContents } from './layerTree';

const layer = (id: string, parent?: string, extra: Partial<Layer> = {}) => ({ id, parent, type: id.startsWith('g') ? 'group' : 'image', visible: true, ...extra }) as Layer;
const ids = (layers: Layer[]) => layers.map(l => l.id).join(' ');
const list = [layer('a'), layer('b', 'g1'), layer('c', 'g2'), layer('g2', 'g1'), layer('g1'), layer('d')];

describe('layer tree', () => {
  it('puts a group right after its contents', () => {
    expect(ids(arrange([layer('g1'), layer('a'), layer('b', 'g1')]))).toBe('b g1 a');
    expect(ids(arrange(list))).toBe(ids(list));
  });
  it('repairs missing and circular parents without losing layers', () => {
    expect(arrange([layer('a', 'gone')])[0].parent).toBeUndefined();
    expect(arrange([layer('g1', 'g2'), layer('g2', 'g1'), layer('a', 'g1')])).toHaveLength(3);
  });
  it('knows contents, visibility and panel rows', () => {
    expect(ids(withContents(list, ['g1']))).toBe('b c g2 g1');
    expect(ids(outermost(list, ['g1', 'c', 'd']))).toBe('g1 d');
    expect(isShown(list.map(l => (l.id === 'g1' ? { ...l, visible: false } : l)), list[2])).toBe(false);
    expect(panelRows(list).map(r => `${r.layer.id}${r.depth}`)).toEqual(['d0', 'g10', 'g21', 'c2', 'b1', 'a0']);
    expect(ids(panelRows(list.map(l => (l.id === 'g1' ? { ...l, collapsed: true } : l))).map(r => r.layer))).toBe('d g1 a');
  });
  it('moves layers and refuses to put a group into itself', () => {
    expect(ids(place(list, 'd', undefined, 0))).toBe('d a b c g2 g1');
    expect(ids(place(list, 'a', 'g2', 1))).toBe('b c a g2 g1 d');
    expect(place(list, 'g1', 'g2', 0)).toBe(list);
  });
});
