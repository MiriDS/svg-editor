import { replaceColor } from '../core/lottie/colors';
import { addShapes, breaksMatte, canRemove, duplicateLayer, removeLayer, reorderLayer } from '../core/lottie/layers';
import type { Layer, Lottie } from '../core/lottie/types';
import { loadGlyphs, outlineAll } from '../core/text/outline';
import type { Node } from '../core/types';
import { az } from '../i18n/az';
import { commit } from './history';
import { get, say, type State } from './state';

/** Redaktə JSON-un surətində gedir: tarixçədəki köhnə obyekt dəyişmir. `false` qaytaran redaktə ləğv olunur. */
export function editLottie(fn: (d: Lottie) => void | false, key: string | null = null, extra: Partial<State> = {}) {
  const { lottie } = get();
  if (!lottie) return;
  const next = structuredClone(lottie);
  if (fn(next) !== false) commit({ lottie: next }, extra, key);
}

export function editLayer(fn: (l: Layer, d: Lottie) => void, key: string | null = null) {
  const { layer } = get();
  if (layer !== null) editLottie((d) => fn(d.layers[layer], d), key);
}

export async function addNodesToLottie(nodes: Node[]) {
  try {
    const paths = nodes.every((n) => n.kind === 'path') ? nodes : outlineAll(nodes, await loadGlyphs());
    if (!paths.length) return;
    editLottie((d) => addShapes(d, get().doc, paths), null, { layer: 0, layerBox: null, tool: 'select', draft: null, pen: null, playing: false });
  } catch {
    say(az.toast.glyphsFailed);
  }
}

export function moveLayerTo(from: number, to: number) {
  const { lottie } = get();
  if (!lottie || to < 0 || to >= lottie.layers.length || from === to) return;
  if (breaksMatte(lottie.layers, from, to)) return say(az.toast.maskLocked);
  editLottie((d) => reorderLayer(d, from, to), null, { layer: to });
}

export function layerCommand(command: 'up' | 'down' | 'duplicate' | 'remove') {
  const { layer: i, lottie } = get();
  if (i === null || !lottie) return;
  if (command === 'up') return moveLayerTo(i, i - 1);
  if (command === 'down') return moveLayerTo(i, i + 1);
  if (!canRemove(lottie.layers, i)) return say(az.toast.maskLocked);
  if (command === 'duplicate') return editLottie((d) => duplicateLayer(d, i), null, { layerBox: null });
  editLottie(
    (d) => {
      if (removeLayer(d, i)) return;
      say(az.toast.lastLayer);
      return false;
    },
    null,
    { layer: null, layerBox: null },
  );
}

/** `only`: bir qatın rəngləri; null: bütün fayl. */
export const recolorLottie = (from: string, to: string, only: number | null, key: string) =>
  editLottie((d) => replaceColor(only === null ? d.layers : [d.layers[only]], d.assets, from, to), key);
