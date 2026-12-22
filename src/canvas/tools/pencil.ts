import { makePath } from '../../core/node';
import { r2 } from '../../core/path/serialize';
import { simplifyPoints, smoothCurve } from '../../core/path/simplify';
import type { Pt } from '../../core/types';
import { az } from '../../i18n/az';
import { addNodes } from '../../store/document';
import { get, set } from '../../store/state';
import type { Tool } from './types';

const TOLERANCE_PX = 2;

export const pencilTool: Tool = {
  cursor: 'crosshair',
  down(p) {
    const points: Pt[] = [[p.x, p.y]];
    return {
      move(q) {
        points.push([q.x, q.y]);
        set({ draft: 'M' + points.map((a) => a.join(' ')).join('L') });
      },
      end() {
        set({ draft: null });
        if (points.length < 3) return;
        const { zoom, color, doc } = get();
        const segs = smoothCurve(simplifyPoints(points, TOLERANCE_PX / zoom));
        addNodes([makePath(az.tools.pencil[0], '', 'none', { segs, stroke: color, strokeWidth: Math.max(1, r2(doc.w / 80)) })]);
      },
    };
  },
};
