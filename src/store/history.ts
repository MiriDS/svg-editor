import { get, set, type Snapshot, type State } from './state';

const LIMIT = 80;
const MERGE_MS = 900;

let lastKey: string | null = null;
let lastTime = 0;

const snapshot = ({ nodes, doc, lottie }: State): Snapshot => ({ nodes, doc, lottie });

/**
 * Sənədi dəyişir və tarixçəyə bir addım yazır. Eyni `key` ilə 900 ms daxilində gələn
 * dəyişikliklər (sürgü, rəng seçici, ox düymələri) əvvəlki addımla birləşir.
 */
export function commit(change: Partial<Snapshot>, extra: Partial<State> = {}, key: string | null = null) {
  const s = get();
  const now = Date.now();
  const merge = key !== null && key === lastKey && now - lastTime < MERGE_MS;
  lastKey = key;
  lastTime = now;
  set({ ...change, past: merge ? s.past : [...s.past.slice(1 - LIMIT), snapshot(s)], future: [], ...extra });
}

/** Sürüşdürmə: `before` götürülür, hərəkət tarixçəsiz yazılır, sonda bir addım olur. */
export const takeSnapshot = () => snapshot(get());

export function commitSince(before: Snapshot, extra: Partial<State> = {}) {
  lastKey = null;
  set((s) => ({ past: [...s.past.slice(1 - LIMIT), before], future: [], ...extra }));
}

function restore(to: Snapshot, past: Snapshot[], future: Snapshot[]) {
  lastKey = null;
  const ids = new Set(to.nodes.map((n) => n.id));
  set((s) => ({
    ...to,
    past,
    future,
    selection: s.selection.filter((id) => ids.has(id)),
    layer: to.lottie && s.layer !== null && s.layer < to.lottie.layers.length ? s.layer : null,
    layerBox: null,
    point: null,
    pen: null,
    draft: null,
    // Rejim dəyişəndə (SVG ↔ Lottie) format və alət uyğunsuz qala bilər.
    ...(!s.lottie !== !to.lottie && { tool: 'select' as const, playing: false, format: to.lottie ? ('lottie' as const) : ('svg' as const) }),
  }));
}

export function undo() {
  const s = get();
  const to = s.past.at(-1);
  if (to) restore(to, s.past.slice(0, -1), [...s.future, snapshot(s)]);
}

export function redo() {
  const s = get();
  const to = s.future.at(-1);
  if (to) restore(to, [...s.past, snapshot(s)], s.future.slice(0, -1));
}
