import type { Node } from '../core/types';
import { get, set, type State, type ToolId } from './state';

export const selectedNodes = (s: Pick<State, 'nodes' | 'selection'> = get()): Node[] => {
  if (!s.selection.length) return [];
  const ids = new Set(s.selection);
  return s.nodes.filter((n) => ids.has(n.id));
};

export const select = (selection: string[]) => set({ selection, point: null });

/** Qrupun üzvü bütün qrupa genişlənir. */
export function groupMembers(id: string): string[] {
  const { nodes } = get();
  const group = nodes.find((n) => n.id === id)?.group;
  return group ? nodes.filter((n) => n.group === group).map((n) => n.id) : [id];
}

export const selectAll = () => select(get().nodes.filter((n) => !n.locked && !n.hidden).map((n) => n.id));

export function setTool(tool: ToolId) {
  const { selection } = get();
  set({
    tool,
    pen: null,
    draft: null,
    point: null,
    playing: false,
    ...(tool === 'node' && selection.length > 1 && { selection: selection.slice(-1) }),
  });
}

/** Lottie qatını seçir. */
export const selectLayer = (layer: number | null) => set((s) => ({ layer, layerBox: s.layer === layer ? s.layerBox : null, playing: false }));
