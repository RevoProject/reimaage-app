import { describe, expect, it } from 'vitest';
import { wrapText } from '../lib/text';
import { deserializeProject } from './projectSerializer';
import { isValidSize, safeFilename } from './imageUtils';

const project = (extra: object = {}) => JSON.stringify({
  metadata: { name: 'x' }, canvas: { width: 10, height: 10 }, layers: [{ id: 'a', name: 'A', opacity: 100 }], ...extra,
});

describe('project files', () => {
  it('accepts a valid project', () => expect(deserializeProject(project()).layers).toHaveLength(1));
  it('rejects damaged files', () => {
    expect(() => deserializeProject('{')).toThrow();
    expect(() => deserializeProject(project({ layers: [] }))).toThrow();
    expect(() => deserializeProject(project({ canvas: { width: 0, height: 10 } }))).toThrow();
  });
  it('rejects pictures that point to the network', () => {
    expect(() => deserializeProject(project({ layerPixelData: { a: 'https://example.com/a.png' } }))).toThrow();
    expect(() => deserializeProject(project({ layers: [{ id: 'a', name: 'A', opacity: 100, mask: { enabled: true, imageData: '//example.com' } }] }))).toThrow();
  });
});

it('file names and sizes', () => {
  expect(safeFilename('a/b:c')).toBe('a_b_c');
  expect(safeFilename('  ')).toBe('export');
  expect(isValidSize(16384, 16384)).toBe(true);
  expect([isValidSize(0, 5), isValidSize(1.5, 5), isValidSize(20000, 5), isValidSize(NaN, 5)]).toEqual([false, false, false, false]);
});

it('wraps text at words, and inside words that are too long', () => {
  const measure = (s: string) => s.length;
  expect(wrapText('ala ma kota', 6, measure)).toEqual(['ala ma', 'kota']);
  expect(wrapText('abcdefgh\nx', 3, measure)).toEqual(['abc', 'def', 'gh', 'x']);
  expect(wrapText('no wrapping here', 0, measure)).toEqual(['no wrapping here']);
});
