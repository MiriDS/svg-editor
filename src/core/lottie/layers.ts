import { az } from '../../i18n/az';
import { nodesBox } from '../node';
import { r2 } from '../path/serialize';
import type { Doc, PathNode } from '../types';
import { buildLottie } from './build';
import { moveLayer } from './transform';
import type { Layer, Lottie, Shape } from './types';

/** Funksiyalar verilən JSON-u yerindəcə dəyişir: store onları surət üzərində çağırır. */

const isMatte = (l: Layer | undefined) => !!(l && (l.tt || l.td));

const nextIndex = (d: Lottie) => Math.max(0, ...d.layers.map((l) => l.ind ?? 0)) + 1;

/** Qatı a → b yerinə qoymaq maska cütünü pozurmu? */
export const breaksMatte = (layers: Layer[], a: number, b: number) =>
  layers.slice(Math.min(a, b), Math.max(a, b) + 1).some(isMatte);

export const canRemove = (layers: Layer[], i: number) => !isMatte(layers[i]);

/** Uşaqları olan qat silinəndə yerində eyni transformlu boş qat qalır. Son qat silinmir: false. */
export function removeLayer(d: Lottie, i: number): boolean {
  const l = d.layers[i];
  if (l.ind !== undefined && d.layers.some((x) => x.parent === l.ind)) {
    const { ind, ip, op, st, ks, sr, parent, ddd } = l;
    d.layers[i] = {
      ty: 3,
      nm: `${l.nm || az.names.layer} (${az.names.connector})`,
      ind, ip, op, st, ks, sr, ddd,
      ...(parent !== undefined && { parent }),
    };
    return true;
  }
  if (d.layers.length < 2) return false;
  d.layers.splice(i, 1);
  return true;
}

export function duplicateLayer(d: Lottie, i: number) {
  const copy = structuredClone(d.layers[i]);
  copy.ind = nextIndex(d);
  copy.nm = `${copy.nm || az.names.layer} ${az.names.copy}`;
  moveLayer(copy, d.w * 0.03, d.h * 0.03);
  d.layers.splice(i, 0, copy);
}

export function reorderLayer(d: Lottie, from: number, to: number) {
  const [l] = d.layers.splice(from, 1);
  d.layers.splice(to, 0, l);
}

/** Fiqurlardan bir yeni qat yaradıb ən üstə qoyur. */
export function addShapes(d: Lottie, doc: Doc, nodes: PathNode[]) {
  const built = buildLottie(doc, nodes.map((n) => ({ ...n, hidden: false })), { animation: false, precision: 3 }).layers;
  let layer = built[0];
  if (built.length > 1) {
    const b = nodesBox(nodes)!;
    const center = [r2(b.x + b.w / 2), r2(b.y + b.h / 2), 0];
    const shapes = built.flatMap((l) => {
      // Qatların öz şəffaflığı qrup transformuna keçir.
      for (const g of l.shapes ?? []) g.it?.forEach((s: Shape) => s.ty === 'tr' && (s.o = l.ks.o));
      return l.shapes ?? [];
    });
    layer = { ...layer, nm: nodes[0].group ?? az.names.added, shapes, ks: { ...layer.ks, p: { a: 0, k: center }, a: { a: 0, k: center }, o: { a: 0, k: 100 } } };
  }
  d.layers.unshift({ ...layer, ip: d.ip, op: d.op, ind: nextIndex(d) });
}
