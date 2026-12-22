import { boxCenter, nodeBox, nodesBox, transformNode } from '../../core/node';
import { rotate, scale, translate } from '../../core/path/matrix';
import { snapLines, snapMove } from '../../core/snap';
import type { Box, Matrix, Node } from '../../core/types';
import { commitSince, takeSnapshot } from '../../store/history';
import { groupMembers, select, selectedNodes } from '../../store/selection';
import { get, set, type Guide, type State } from '../../store/state';
import { dataOf, hitNode } from '../hit';
import type { Drag, Pointer, Tool } from './types';

const SNAP_PX = 6;
const ROTATE_STEP = Math.PI / 12;

/** Seçimi hərəkət boyu `matrix` ilə çevirir, sonda bir tarixçə addımı yazır. */
export function transformDrag(matrix: (p: Pointer) => Matrix): Drag {
  const before = takeSnapshot();
  const ids = new Set(get().selection);
  return {
    move(p) {
      const m = matrix(p);
      set({ nodes: before.nodes.map((n) => (ids.has(n.id) && !n.locked ? transformNode(n, m) : n)) });
    },
    end(_, moved) {
      if (moved) commitSince(before, { guides: [] });
    },
  };
}

function rotateDrag(start: Pointer, b: Box): Drag {
  const [cx, cy] = boxCenter(b);
  const from = Math.atan2(start.y - cy, start.x - cx);
  return transformDrag((p) => {
    let a = Math.atan2(p.y - cy, p.x - cx) - from;
    if (p.shift) a = Math.round(a / ROTATE_STEP) * ROTATE_STEP;
    return rotate(a, cx, cy);
  });
}

/** hx, hy: tutacağın çərçivədəki yeri (0, 0.5, 1). Əks tərəf yerində qalır. */
function resizeDrag(start: Pointer, b: Box, hx: number, hy: number): Drag {
  const factor = (delta: number, h: number, size: number) => (h === 0.5 || !size ? 1 : Math.max(0.01, 1 + (delta * (h * 2 - 1)) / size));
  return transformDrag((p) => {
    let kx = factor(p.x - start.x, hx, b.w);
    let ky = factor(p.y - start.y, hy, b.h);
    if (p.shift) kx = ky = hx === 0.5 ? ky : hy === 0.5 ? kx : Math.max(kx, ky);
    return scale(kx, ky, b.x + b.w * (1 - hx), b.y + b.h * (1 - hy));
  });
}

function moveDrag(start: Pointer, clicked: string | null): Drag {
  const s = get();
  const ids = new Set(s.selection);
  const box = nodesBox(selectedNodes(s))!;
  const lines = snapLines(s.doc, s.nodes.filter((n) => !ids.has(n.id) && !n.hidden));
  const drag = transformDrag((p) => {
    let dx = p.x - start.x;
    let dy = p.y - start.y;
    if (p.shift) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    const guides: Guide[] = [];
    const { snap, zoom } = get();
    if (snap && !p.alt) {
      const r = snapMove(box, dx, dy, lines, SNAP_PX / zoom);
      // Shift ilə bağlanan ox yapışma ilə sürüşməsin.
      if (!p.shift || dx) {
        dx = r.dx;
        if (r.x !== null) guides.push(['x', r.x]);
      }
      if (!p.shift || dy) {
        dy = r.dy;
        if (r.y !== null) guides.push(['y', r.y]);
      }
    }
    set({ guides });
    return translate(dx, dy);
  });
  return {
    move: drag.move,
    end(p, moved) {
      drag.end?.(p, moved);
      if (moved || p.shift) return;
      // Seçilmişin üzərində sadə klik: altdakı fiqur seçilir. Tək seçilmiş üzv qrupa qayıtmır.
      const { selection } = get();
      if (!clicked) select([]);
      else if (selection.length !== 1 || selection[0] !== clicked) select(start.alt ? [clicked] : groupMembers(clicked));
    },
  };
}

function marqueeDrag(start: Pointer): Drag {
  const s = get();
  const keep = start.shift ? s.selection : [];
  return {
    move(p) {
      const r: Box = { x: Math.min(p.x, start.x), y: Math.min(p.y, start.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
      const touched = (n: Node) => {
        if (n.hidden || n.locked) return false;
        const b = nodeBox(n);
        const overlaps = b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;
        // Çərçivə bütövlükdə fiqurun içindədirsə (məsələn, fonun), o seçilmir.
        const surrounds = b.x < r.x && b.y < r.y && b.x + b.w > r.x + r.w && b.y + b.h > r.y + r.h;
        return overlaps && !surrounds;
      };
      set({ marquee: r, selection: [...new Set([...keep, ...s.nodes.filter(touched).flatMap((n) => groupMembers(n.id))])] });
    },
    end: () => set({ marquee: null }),
  };
}

function pick(id: string, p: Pointer, s: State): string[] {
  const unit = p.alt ? [id] : groupMembers(id);
  if (!p.shift) return s.selection.includes(id) ? s.selection : unit;
  return unit.every((i) => s.selection.includes(i)) ? s.selection.filter((i) => !unit.includes(i)) : [...new Set([...s.selection, ...unit])];
}

export const selectTool: Tool = {
  cursor: 'default',
  down(p) {
    const s = get();
    const handle = dataOf(p, 'handle');
    const box = nodesBox(selectedNodes(s));
    if (handle && box) {
      if (handle === 'rotate') return rotateDrag(p, box);
      const [hx, hy] = handle.split(',').map(Number);
      return resizeDrag(p, box, hx, hy);
    }
    const id = hitNode(p);
    if (dataOf(p, 'box') && !p.shift) return moveDrag(p, id);
    if (!id) {
      if (!p.shift) select([]);
      return marqueeDrag(p);
    }
    const next = pick(id, p, s);
    const already = next === s.selection;
    if (!already) select(next);
    if (next.includes(id)) return moveDrag(p, id);
  },
  doubleClick(p) {
    const id = hitNode(p);
    const { nodes, selection } = get();
    const n = nodes.find((x) => x.id === id);
    if (!n) return;
    if (n.group && selection.length > 1) return select([n.id]);
    set({ selection: [n.id], point: null, rightTab: 'design', ...(n.kind === 'path' && { tool: 'node' }) });
  },
};
