/**
 * Groups on a flat list. Layers are listed bottom to top and a group directly follows its contents,
 * so the reversed list reads like the Layers panel: the group first, then what is inside.
 */
import type { Layer } from '../../types/editor';

export const childrenOf = (layers: Layer[], parent?: string) => layers.filter(l => l.parent === parent);

/** Restores the order described above and repairs missing or circular parents. */
export function arrange(layers: Layer[]): Layer[] {
  const groups = new Set(layers.filter(l => l.type === 'group').map(l => l.id));
  const list = layers.map(l => (l.parent !== undefined && !groups.has(l.parent) ? { ...l, parent: undefined } : l));
  const out: Layer[] = [];
  const done = new Set<string>();
  const visit = (l: Layer) => {
    if (done.has(l.id)) return;
    done.add(l.id);
    if (l.type === 'group') childrenOf(list, l.id).forEach(visit);
    out.push(l);
  };
  childrenOf(list).forEach(visit);
  // Whatever is left belongs to a circle of groups.
  for (const l of list) if (!done.has(l.id)) { done.add(l.id); out.push({ ...l, parent: undefined }); }
  return out;
}

export function ancestorsOf(layers: Layer[], layer: Layer): Layer[] {
  const out: Layer[] = [];
  for (let at = layer; at.parent !== undefined;) {
    const next = layers.find(l => l.id === at.parent);
    if (!next || out.includes(next)) break;
    out.push(next);
    at = next;
  }
  return out;
}

/** The given layers and everything inside them. */
export function withContents(layers: Layer[], ids: string[]): Layer[] {
  return layers.filter(l => ids.includes(l.id) || ancestorsOf(layers, l).some(a => ids.includes(a.id)));
}

/** Leaves out layers whose group is on the list as well. */
export function outermost(layers: Layer[], ids: string[]): Layer[] {
  return layers.filter(l => ids.includes(l.id) && !ancestorsOf(layers, l).some(a => ids.includes(a.id)));
}

export const isShown = (layers: Layer[], layer: Layer) => layer.visible && ancestorsOf(layers, layer).every(a => a.visible);

/** Rows of the Layers panel, top to bottom, without the contents of folded groups. */
export function panelRows(layers: Layer[]): { layer: Layer; depth: number }[] {
  return [...layers].reverse().flatMap(layer => {
    const above = ancestorsOf(layers, layer);
    return above.some(a => a.collapsed) ? [] : [{ layer, depth: above.length }];
  });
}

/** Moves a layer with its contents to a position among the children of `parent`; index counts without the layer itself. */
export function place(layers: Layer[], id: string, parent: string | undefined, index: number): Layer[] {
  const moved = layers.find(l => l.id === id);
  if (!moved || (parent !== undefined && withContents(layers, [id]).some(l => l.id === parent))) return layers;
  const siblings = childrenOf(layers, parent).filter(l => l.id !== id);
  siblings.splice(index, 0, { ...moved, parent });
  const taken = new Set(siblings.map(l => l.id));
  return arrange([...layers.filter(l => !taken.has(l.id)), ...siblings]);
}
