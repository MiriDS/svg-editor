import { get, set } from '../../store/state';
import { zoomBy } from '../../store/view';
import type { Tool } from './types';

export const handTool: Tool = {
  cursor: 'grab',
  down(p) {
    const { panX, panY } = get();
    return {
      move(q) {
        const { zoom } = get();
        set({ panX: panX - (q.clientX - p.clientX) / zoom, panY: panY - (q.clientY - p.clientY) / zoom, autoFit: false });
      },
    };
  },
};

export const zoomTool: Tool = {
  cursor: 'zoom-in',
  down: (p) => zoomBy(p.alt ? 1 / 1.5 : 1.5, p),
};
