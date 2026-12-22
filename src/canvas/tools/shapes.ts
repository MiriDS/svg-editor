import { makePath } from '../../core/node';
import { r2 } from '../../core/path/serialize';
import { ellipsePath, polygonPath, rectPath } from '../../core/path/shapes';
import type { Box } from '../../core/types';
import { az } from '../../i18n/az';
import { addNodes } from '../../store/document';
import { get, set } from '../../store/state';
import type { Pointer, Tool } from './types';

/** Sürümə ilə çəkilən fiqur aləti: `path` iki nöqtədən kontur qurur. */
const drawTool = (name: string, path: (from: Pointer, to: Pointer) => string, line = false): Tool => ({
  cursor: 'crosshair',
  down(from) {
    let d: string | null = null;
    return {
      move(to) {
        d = path(from, to);
        set({ draft: d });
      },
      end() {
        set({ draft: null });
        if (!d) return;
        const { color, doc } = get();
        const stroke = { stroke: color, strokeWidth: Math.max(1, r2(doc.w / 100)) };
        addNodes([makePath(name, d, line ? 'none' : color, line ? stroke : {})], { tool: 'select' });
      },
    };
  },
});

/** Shift: tərəflər bərabər. */
function dragBox(from: Pointer, to: Pointer): Box {
  let w = to.x - from.x;
  let h = to.y - from.y;
  if (to.shift) {
    const m = Math.max(Math.abs(w), Math.abs(h));
    w = m * (Math.sign(w) || 1);
    h = m * (Math.sign(h) || 1);
  }
  return { x: Math.min(from.x, from.x + w), y: Math.min(from.y, from.y + h), w: Math.abs(w), h: Math.abs(h) };
}

export const rectTool = drawTool(az.tools.rect[0], (a, b) => {
  const { x, y, w, h } = dragBox(a, b);
  return rectPath(x, y, w, h, get().radius);
});

export const ellipseTool = drawTool(az.tools.ellipse[0], (a, b) => {
  const { x, y, w, h } = dragBox(a, b);
  return ellipsePath(x + w / 2, y + h / 2, w / 2, h / 2);
});

export const polygonTool = drawTool(az.tools.polygon[0], (a, b) => polygonPath(dragBox(a, b), get().sides, false));
export const starTool = drawTool(az.tools.star[0], (a, b) => polygonPath(dragBox(a, b), get().sides, true));

export const lineTool = drawTool(
  az.tools.line[0],
  (a, b) => {
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    if (b.shift) {
      const length = Math.hypot(dx, dy);
      const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
      dx = Math.cos(angle) * length;
      dy = Math.sin(angle) * length;
    }
    return `M${a.x} ${a.y}L${a.x + dx} ${a.y + dy}`;
  },
  true,
);
