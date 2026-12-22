import { insertPoint, moveAnchor, moveHandle } from '../../core/path/nodes';
import type { PathNode } from '../../core/types';
import { commit, commitSince, takeSnapshot } from '../../store/history';
import { select, selectedNodes } from '../../store/selection';
import { get, set } from '../../store/state';
import { dataOf, hitNode } from '../hit';
import type { Pointer, Tool } from './types';

const INSERT_PX = 14;

const edited = (): PathNode | null => {
  const [n] = selectedNodes();
  return n?.kind === 'path' ? n : null;
};

const insertAt = (n: PathNode, p: Pointer) => insertPoint(n.segs, p.x, p.y, INSERT_PX / get().zoom);

export const nodeTool: Tool = {
  cursor: 'default',
  down(p) {
    const n = edited();
    const key = dataOf(p, 'anchor');
    if (n && key && !n.locked) {
      // «3:0» nöqtə, «3:1» və «3:2» tutacaqlar
      const [index, which] = key.split(':').map(Number);
      if (!which) set({ point: index });
      const before = takeSnapshot();
      return {
        move(q) {
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const segs = which ? moveHandle(n.segs, index, which as 1 | 2, dx, dy) : moveAnchor(n.segs, index, dx, dy);
          set({ nodes: before.nodes.map((x) => (x.id === n.id ? { ...n, segs } : x)) });
        },
        end: (_, moved) => moved && commitSince(before),
      };
    }
    // Konturun yaxınlığında klik seçimi dəyişmir: iki klik oraya nöqtə əlavə edəcək.
    if (n && insertAt(n, p)) return;
    const id = hitNode(p);
    select(id ? [id] : []);
  },
  doubleClick(p) {
    const n = edited();
    if (!n || n.locked || dataOf(p, 'anchor')) return;
    const r = insertAt(n, p);
    if (r) commit({ nodes: get().nodes.map((x) => (x.id === n.id ? { ...n, segs: r.segs } : x)) }, { point: r.index });
  },
};
