import { create } from 'zustand';
import type { Lottie } from '../core/lottie/types';
import { blankDoc } from '../core/sample';
import type { Box, Doc, Node, Pt } from '../core/types';
import { az } from '../i18n/az';

export type ToolId =
  | 'select' | 'node' | 'pen' | 'pencil' | 'rect' | 'ellipse' | 'polygon' | 'star' | 'line'
  | 'text' | 'eyedropper' | 'hand' | 'zoom';

export type ExportFormat = 'svg' | 'png' | 'jsx' | 'native' | 'uri' | 'json' | 'lottie';

/** Tarixçəyə düşən hissə. Dəyişməzdir: hər dəyişiklik yeni obyekt yaradır. */
export interface Snapshot {
  nodes: Node[];
  doc: Doc;
  /** null: SVG rejimi. Dolu olanda JSON əsas mənbədir, `nodes` boşdur. */
  lottie: Lottie | null;
}

export interface PenPoint {
  x: number;
  y: number;
  hx: number;
  hy: number;
}

export type Guide = ['x' | 'y', number];

export interface State extends Snapshot {
  past: Snapshot[];
  future: Snapshot[];

  /** Seçilmiş fiqurların id-ləri (SVG). */
  selection: string[];
  /** Seçilmiş qatın indeksi (Lottie). */
  layer: number | null;
  /** Seçilmiş Lottie qatının ekrandakı çərçivəsi, lövhə vahidi ilə. */
  layerBox: Box | null;
  /** Düyün alətində seçilmiş nöqtənin indeksi. */
  point: number | null;

  tool: ToolId;
  sides: number;
  radius: number;
  /** Yeni fiqurların rəngi. */
  color: string;
  snap: boolean;
  grid: boolean;

  zoom: number;
  panX: number;
  panY: number;
  viewW: number;
  viewH: number;
  /** Pəncərə dəyişəndə lövhə yenidən sığdırılsın (istifadəçi özü sürüşdürənə qədər). */
  autoFit: boolean;

  /** Müvəqqəti cizgilər. */
  draft: string | null;
  pen: PenPoint[] | null;
  marquee: Box | null;
  guides: Guide[];

  playing: boolean;
  leftTab: 'layers' | 'library';
  rightTab: 'design' | 'animation' | 'code';
  sheet: 'left' | 'right' | null;
  collapsed: Record<string, boolean>;
  view: 'start' | 'editor';
  exporting: boolean;
  format: ExportFormat;
  toast: string;
}

export const initialState: State = {
  nodes: [],
  doc: blankDoc(512, 512, az.untitled),
  lottie: null,
  past: [],
  future: [],
  selection: [],
  layer: null,
  layerBox: null,
  point: null,
  tool: 'select',
  sides: 6,
  radius: 0,
  color: '#d8283f',
  snap: true,
  grid: true,
  zoom: 1,
  panX: 0,
  panY: 0,
  viewW: 0,
  viewH: 0,
  autoFit: true,
  draft: null,
  pen: null,
  marquee: null,
  guides: [],
  playing: false,
  leftTab: 'layers',
  rightTab: 'design',
  sheet: null,
  collapsed: {},
  view: 'start',
  exporting: false,
  format: 'svg',
  toast: '',
};

/** Əməliyyatlar store/ içindəki adi funksiyalardır, burada yalnız vəziyyət saxlanır. */
export const useEditor = create<State>()(() => initialState);
export const get = useEditor.getState;
export const set = useEditor.setState;

export const isLottieFormat = (f: ExportFormat) => f === 'json' || f === 'lottie';

/** Lövhə → ekran. */
export const toScreen = (s: Pick<State, 'zoom' | 'panX' | 'panY'>, x: number, y: number): Pt => [(x - s.panX) * s.zoom, (y - s.panY) * s.zoom];

let toastTimer: ReturnType<typeof setTimeout>;
export function say(toast: string) {
  clearTimeout(toastTimer);
  set({ toast });
  toastTimer = setTimeout(() => set({ toast: '' }), 3200);
}

/** Zaman xətti Lottie rejimində həmişə, SVG rejimində «Animasiya» bölməsində açıqdır. */
export const hasTimeline = (s: State) => !!s.lottie || s.rightTab === 'animation';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
