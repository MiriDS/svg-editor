import { moveLayer, parentMatrix, toParentSpace } from '../core/lottie/transform';
import {
  copySelected, deleteSelected, deleteSelectedPoint, duplicateSelected, groupSelected, nudge, pasteCopied, reorderSelected, ungroupSelected,
} from '../store/document';
import { redo, undo } from '../store/history';
import { editLayer, layerCommand } from '../store/lottie';
import { selectAll, selectLayer, setTool } from '../store/selection';
import { get, set } from '../store/state';
import { fit, zoomBy } from '../store/view';
import { currentFrame } from './player';
import { TOOLS } from './tools';
import { finishPen } from './tools/pen';

/** Space basılı olanda istənilən alət müvəqqəti «Əl» olur. */
let space = false;
export const isSpaceHeld = () => space;

const ARROWS: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };

function nudgeLayer(dx: number, dy: number) {
  const { layer, lottie } = get();
  if (layer === null || !lottie) return;
  const delta = toParentSpace(parentMatrix(lottie.layers, layer, currentFrame()), dx, dy);
  editLayer((l) => moveLayer(l, ...delta), 'nudge');
}

/** Tanınan düyməni icra edir. false: brauzerə qalır. */
function handle(e: KeyboardEvent, onButton: boolean): boolean {
  const s = get();
  const lottie = !!s.lottie;
  const k = e.key.toLowerCase();

  if (e.ctrlKey || e.metaKey) {
    if (e.altKey) return false;
    if (k === 'z') return (e.shiftKey ? redo : undo)(), true;
    if (k === 'y') return redo(), true;
    if (k === 's') return set({ exporting: true, playing: false }), true;
    if (k === 'd') return lottie ? layerCommand('duplicate') : duplicateSelected(), true;
    if (lottie) return false;
    if (k === 'g') return (e.shiftKey ? ungroupSelected : groupSelected)(), true;
    if (k === 'c') return copySelected(), false;
    if (k === 'v') return pasteCopied(), true;
    if (k === 'a') return selectAll(), true;
    return false;
  }
  if (e.altKey) return false;

  if (k === 'delete' || k === 'backspace') {
    if (lottie) layerCommand('remove');
    else if (s.tool === 'node' && s.point !== null) deleteSelectedPoint();
    else deleteSelected();
    return true;
  }
  if (k === 'escape') {
    if (s.pen) finishPen(false);
    else if (s.sheet) set({ sheet: null });
    else if (lottie) {
      selectLayer(null);
      setTool('select');
    } else set({ selection: [], tool: 'select', point: null });
    return true;
  }
  if (k === 'enter' && s.pen) return finishPen(false), true;
  if (k === ' ' && !onButton) return (space = true);
  if (k in ARROWS) {
    if (lottie ? s.layer === null : !s.selection.length) return false;
    const step = e.shiftKey ? 10 : 1;
    const [x, y] = ARROWS[k];
    (lottie ? nudgeLayer : nudge)(x * step, y * step);
    return true;
  }
  if (k === '+' || k === '=') return zoomBy(1.25), true;
  if (k === '-') return zoomBy(0.8), true;
  if (k === '0') return fit(), true;
  if (k === ']' || k === '[') {
    if (lottie) layerCommand(k === ']' ? 'up' : 'down');
    else reorderSelected(k === ']' ? 'front' : 'back');
    return true;
  }
  const tool = TOOLS.find((t) => t.key.toLowerCase() === k);
  if (!tool || (lottie && tool.svgOnly)) return false;
  setTool(tool.id);
  return true;
}

export function listenShortcuts() {
  const down = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    const s = get();
    if (s.view !== 'editor' || s.exporting || e.defaultPrevented) return;
    const slider = t.matches?.('input[type=range], input[type=color], input[type=checkbox], [role=slider]');
    if (!slider && t.matches?.('input, textarea, select')) return;
    // Sürgü ox düymələrini özü işlədir, qalan qısayollar (məsələn, geri alma) orada da keçərlidir.
    if (slider && (/^Arrow/.test(e.key) || e.key === 'Enter')) return;
    if (handle(e, !!t.closest?.('button, a, label, input'))) e.preventDefault();
  };
  const up = (e: KeyboardEvent) => {
    if (e.key === ' ') space = false;
  };
  const blur = () => (space = false);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
  };
}
