import { az } from '../../i18n/az';
import { patchSelected } from '../../store/document';
import { get, say, set } from '../../store/state';
import { hitNode } from '../hit';
import type { Tool } from './types';

export const eyedropperTool: Tool = {
  cursor: 'crosshair',
  down(p) {
    const id = hitNode(p);
    const n = get().nodes.find((x) => x.id === id);
    if (!n) return;
    const color = n.fill === 'none' ? n.stroke : n.fill;
    if (get().selection.length) patchSelected({ fill: color, gradient: n.gradient });
    set({ color });
    say(az.toast.color(color));
  },
};
