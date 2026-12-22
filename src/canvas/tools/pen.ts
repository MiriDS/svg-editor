import { makePath } from '../../core/node';
import { r2 } from '../../core/path/serialize';
import { az } from '../../i18n/az';
import { addNodes } from '../../store/document';
import { get, set, type PenPoint } from '../../store/state';
import type { Tool } from './types';

const CLOSE_PX = 9;
const SAME_PX = 3;

const segment = (a: PenPoint, b: PenPoint) =>
  a.hx || a.hy || b.hx || b.hy
    ? `C${a.x + a.hx} ${a.y + a.hy} ${b.x - b.hx} ${b.y - b.hy} ${b.x} ${b.y}`
    : `L${b.x} ${b.y}`;

/** Qələmin nöqtələrindən kontur; `next`: göstəriciyə qədər uzanan hissə. */
export function penPath(points: PenPoint[], next?: { x: number; y: number } | null, close = false): string {
  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) d += segment(points[i - 1], points[i]);
  const last = points[points.length - 1];
  if (next) d += segment(last, { ...next, hx: 0, hy: 0 });
  if (close) d += segment(last, points[0]) + 'Z';
  return d;
}

export function finishPen(close: boolean) {
  const { pen, color, doc } = get();
  set({ pen: null, draft: null });
  if (!pen || pen.length < 2) return;
  const style = close ? {} : { stroke: color, strokeWidth: Math.max(1, r2(doc.w / 100)) };
  addNodes([makePath(az.tools.pen[0], penPath(pen, null, close), close ? color : 'none', style)], { tool: 'select' });
}

export const penTool: Tool = {
  cursor: 'crosshair',
  down(p) {
    const { pen, zoom } = get();
    const points = pen ?? [];
    const near = (q: PenPoint | undefined, px: number) => !!q && Math.hypot(q.x - p.x, q.y - p.y) < px / zoom;
    if (points.length > 1 && near(points[0], CLOSE_PX)) return finishPen(true);
    if (near(points.at(-1), SAME_PX)) return;
    const next = [...points, { x: p.x, y: p.y, hx: 0, hy: 0 }];
    set({ pen: next, selection: [], draft: penPath(next) });
    return {
      move(q) {
        const bent = [...points, { x: p.x, y: p.y, hx: q.x - p.x, hy: q.y - p.y }];
        set({ pen: bent, draft: penPath(bent) });
      },
    };
  },
  hover(p) {
    const { pen } = get();
    if (pen) set({ draft: penPath(pen, p) });
  },
  doubleClick: () => finishPen(false),
};
