import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePath } from '../../src/core/node';
import { rectPath } from '../../src/core/path/shapes';
import { fold } from '../../src/library/search';
import { alignSelected, duplicateSelected, groupSelected, moveNodesAbove, nudge, patchSelected, reorderSelected } from '../../src/store/document';
import { commitSince, redo, takeSnapshot, undo } from '../../src/store/history';
import { get, initialState, set } from '../../src/store/state';

const names = () => get().nodes.map((n) => n.name).join('');
const nodes = 'abcd'.split('').map((id, i) => ({ ...makePath(id, rectPath(i * 20, i * 5, 10, 10), '#ff0000'), id }));

beforeEach(() => {
  vi.useFakeTimers();
  set({ ...initialState, nodes, selection: ['a'] }, true);
  vi.advanceTimersByTime(5000);
});

describe('tarixçə', () => {
  it('900 ms daxilində eyni növ dəyişiklik bir addımdır', () => {
    nudge(1, 0);
    vi.advanceTimersByTime(500);
    nudge(1, 0);
    expect(get().past).toHaveLength(1);
    vi.advanceTimersByTime(1000);
    nudge(1, 0);
    expect(get().past).toHaveLength(2);
    patchSelected({ fill: '#00ff00' }, 'fill');
    expect(get().past).toHaveLength(3);
    undo();
    undo();
    undo();
    expect(get().nodes).toBe(nodes);
    redo();
    expect(get().nodes[0]).toMatchObject({ segs: [['M', 2, 0], ['L', 12, 0], ['L', 12, 10], ['L', 2, 10], ['Z']] });
    // Dəyişməyən fiqurlar eyni obyektdir: yenidən çəkilmir.
    expect(get().nodes[1]).toBe(nodes[1]);
  });
  it('sürüşdürmə bir addımdır, uzunluq 80-dən çox olmur', () => {
    const before = takeSnapshot();
    for (let i = 0; i < 10; i++) set({ nodes: nodes.slice(i % 2) });
    commitSince(before);
    expect(get().past).toHaveLength(1);
    for (let i = 0; i < 100; i++) patchSelected({ opacity: i / 100 });
    expect(get().past).toHaveLength(80);
  });
});

describe('sıra və qruplar', () => {
  it('önə, arxaya, qruplaşdırma', () => {
    reorderSelected('front');
    expect(names()).toBe('bcda');
    reorderSelected('back');
    expect(names()).toBe('abcd');
    set({ selection: ['a', 'c'] });
    groupSelected();
    expect(get().nodes.filter((n) => n.group).map((n) => n.id)).toEqual(['a', 'c']);
    const at = get().nodes.map((n) => !!n.group);
    expect(at.lastIndexOf(true) - at.indexOf(true)).toBe(1);
    // Qrupun bir üzvü qrupun içində yer dəyişir.
    set({ selection: ['a'] });
    reorderSelected('front');
    expect(get().nodes.filter((n) => n.group).map((n) => n.id)).toEqual(['c', 'a']);
  });
  it('panel sürüşdürməsi və surət', () => {
    moveNodesAbove(['a'], ['c'], null);
    expect(names()).toBe('bcad');
    set({ selection: ['b', 'd'] });
    groupSelected();
    duplicateSelected();
    expect(get().nodes).toHaveLength(6);
    expect(new Set(get().nodes.map((n) => n.id)).size).toBe(6);
    expect(new Set(get().nodes.flatMap((n) => n.group ?? [])).size).toBe(2);
  });
  it('düzləndirmə və bərabər paylama', () => {
    set({ selection: ['a', 'b', 'c', 'd'] });
    alignSelected('top');
    expect(get().nodes.map((n) => n.kind === 'path' && n.segs[0][2])).toEqual([0, 0, 0, 0]);
    set({ selection: ['a'] });
    alignSelected('right');
    expect(get().nodes[0]).toMatchObject({ segs: expect.arrayContaining([['L', 512, 10]]) });
  });
});

it('axtarış diakritikasız da işləyir', () => {
  expect(fold(' Ürək ')).toBe('urek');
  expect(fold('IŞIQ')).toBe('isiq');
  expect(fold('İşıq')).toBe('isiq');
});
