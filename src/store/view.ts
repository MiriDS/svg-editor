import type { Doc } from '../core/types';
import { get, set, type State } from './state';

const MIN_ZOOM = 0.05;
const MAX_ZOOM = 120;

/** Lövhəni alətlər və xətkeşlər üçün boşluq saxlamaqla ekrana sığdırır. */
export function fitTo(doc: Pick<Doc, 'w' | 'h'>, s: Pick<State, 'viewW' | 'viewH'> = get()) {
  const zoom = Math.max(MIN_ZOOM, Math.min((s.viewW - 110) / doc.w, (s.viewH - 170) / doc.h, 60));
  return { zoom, panX: doc.w / 2 - s.viewW / 2 / zoom, panY: doc.h / 2 - s.viewH / 2 / zoom, autoFit: true };
}

export const fit = () => set((s) => fitTo(s.doc, s));

export function resizeView(viewW: number, viewH: number) {
  const s = get();
  if (!viewW || !viewH || (viewW === s.viewW && viewH === s.viewH)) return;
  set({ viewW, viewH, ...(s.autoFit && fitTo(s.doc, { viewW, viewH })) });
}

/** `at` (lövhə koordinatı) ekranda yerində qalır; verilməsə, görünən hissənin mərkəzi. */
export function zoomBy(factor: number, at?: { x: number; y: number }) {
  const s = get();
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, s.zoom * factor));
  const p = at ?? { x: s.panX + s.viewW / 2 / s.zoom, y: s.panY + s.viewH / 2 / s.zoom };
  const k = s.zoom / zoom;
  set({ zoom, panX: p.x - (p.x - s.panX) * k, panY: p.y - (p.y - s.panY) * k, autoFit: false });
}

export const panBy = (dx: number, dy: number) =>
  set((s) => ({ panX: s.panX + dx / s.zoom, panY: s.panY + dy / s.zoom, autoFit: false }));
