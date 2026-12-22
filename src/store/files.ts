import { buildLottie } from '../core/lottie/build';
import { layerIssues } from '../core/lottie/issues';
import { readLottie } from '../core/lottie/read';
import type { Lottie } from '../core/lottie/types';
import { boxCenter, freeGroupName, makePath, newId, nodesBox, transformNode } from '../core/node';
import { multiply, scale, translate } from '../core/path/matrix';
import { blankDoc, pomegranate, teaGlass } from '../core/sample';
import { byteLength } from '../core/svg/export';
import { importSvg } from '../core/svg/import';
import type { Doc, Matrix, Node, PathNode } from '../core/types';
import { az } from '../i18n/az';
import { addNodes } from './document';
import { commit } from './history';
import { get, isLottieFormat, prefersReducedMotion, say, type Snapshot, type State } from './state';
import { fitTo } from './view';

const baseName = (file: string) => file.replace(/\.(svg|json|lottie)$/i, '');
const message = (e: unknown) => (e instanceof Error && e.message ? e.message : az.errors.openFailed);

/** Sənədi bütövlükdə əvəz edir. Geri alma ilə əvvəlkinə qayıtmaq olur. */
function openDocument(next: Snapshot, extra: Partial<State> = {}) {
  const { format } = get();
  const lottie = !!next.lottie;
  commit(next, {
    selection: [],
    layer: null,
    layerBox: null,
    point: null,
    pen: null,
    draft: null,
    tool: 'select',
    view: 'editor',
    playing: false,
    collapsed: {},
    sheet: null,
    leftTab: 'layers',
    format: lottie ? 'lottie' : get().lottie && isLottieFormat(format) ? 'svg' : format,
    ...fitTo(next.doc),
    ...extra,
  });
}

export const openBlank = (w: number, h: number) => openDocument({ nodes: [], doc: blankDoc(w, h, az.untitled), lottie: null });

/** SVG kodunu açır; alınmasa xəta atır. */
export function openSvg(text: string, name: string) {
  const r = importSvg(text);
  openDocument({ nodes: r.nodes, lottie: null, doc: { ...blankDoc(r.w, r.h, name), title: r.title, desc: r.desc, originalSize: byteLength(text) } });
  say(r.unsupported ? az.toast.openedLossy(r.unsupported) : az.toast.opened(r.nodes.length));
}

export function openLottie(lottie: Lottie, name: string) {
  openDocument({ nodes: [], lottie, doc: { ...blankDoc(lottie.w, lottie.h, name), baseFps: lottie.fr } }, { playing: !prefersReducedMotion() });
  const lossy = lottie.layers.filter((l) => layerIssues(l).length).length;
  say(lossy ? az.toast.lottieOpenedLossy(lottie.layers.length, lossy) : az.toast.lottieOpened(lottie.layers.length));
}

export function openSvgSample() {
  openDocument({ ...pomegranate(), lottie: null }, { collapsed: { Dənələr: true } });
}

export function openLottieSample() {
  const { doc, nodes } = teaGlass();
  openLottie(buildLottie(doc, nodes as PathNode[]), doc.name);
}

/** Faylı oxuyub yeni sənəd kimi açır. Xəta mətni qaytarır, uğurda null. */
export async function openFile(file: File): Promise<string | null> {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (/\.(json|lottie)$/i.test(file.name)) openLottie(readLottie(bytes), baseName(file.name));
    else if (/svg/i.test(file.type + file.name)) openSvg(new TextDecoder().decode(bytes), baseName(file.name));
    else return az.errors.fileType;
    return null;
  } catch (e) {
    return message(e);
  }
}

/** Fiqurları verilən ölçüyə sığdırıb nöqtəyə mərkəzləyir. */
const placeAt = (nodes: Node[], k: number, at: { x: number; y: number }): Matrix => {
  const [cx, cy] = boxCenter(nodesBox(nodes)!);
  return multiply(translate(at.x, at.y), multiply(scale(k, k), translate(-cx, -cy)));
};

const docCenter = (d: Doc) => ({ x: d.w / 2, y: d.h / 2 });

/** Başqa SVG faylını hazırkı sənədə əlavə edir. */
export async function insertFile(file: File, at = docCenter(get().doc)) {
  if (!/svg/i.test(file.type + file.name)) {
    const error = await openFile(file);
    if (error) say(error);
    return;
  }
  try {
    const r = importSvg(await file.text());
    const { doc, nodes } = get();
    const b = nodesBox(r.nodes)!;
    const m = placeAt(r.nodes, Math.min(1, (doc.w * 0.5) / (b.w || 1), (doc.h * 0.5) / (b.h || 1)), at);
    const group = r.nodes.length > 1 ? freeGroupName(az.names.added, nodes) : null;
    addNodes(r.nodes.map((n) => ({ ...transformNode(n, m, true), group })), { tool: 'select' });
    say(r.unsupported ? az.toast.insertedLossy(r.unsupported) : az.toast.inserted);
  } catch (e) {
    say(message(e));
  }
}

const ICON_SHARE = 0.26;

/** Kitabxana ikonu: lövhənin 26%-i ölçüsündə. */
export function insertIcon(name: string, d: string, size: number, line: boolean, at = docCenter(get().doc)) {
  const { doc, color } = get();
  const k = (Math.min(doc.w, doc.h) * ICON_SHARE) / size;
  const m = multiply(translate(at.x, at.y), multiply(scale(k, k), translate(-size / 2, -size / 2)));
  const node = makePath(name, d, line ? 'none' : color, line ? { stroke: color, strokeWidth: 2 } : {});
  addNodes([transformNode(node, m, true)], { tool: 'select' });
}

/** «Mənim» bölməsindən saxlanmış seçim. */
export function insertSaved(name: string, nodes: Node[], at = docCenter(get().doc)) {
  const { doc } = get();
  const b = nodesBox(nodes)!;
  const m = placeAt(nodes, (Math.min(doc.w, doc.h) * ICON_SHARE) / Math.max(b.w, b.h, 0.01), at);
  const group = nodes.length > 1 ? freeGroupName(name, get().nodes) : null;
  addNodes(nodes.map((n) => ({ ...transformNode(n, m, true), id: newId(), group })), { tool: 'select' });
}
