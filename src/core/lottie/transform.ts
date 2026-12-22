import { apply, IDENTITY, multiply, rotate, scale } from '../path/matrix';
import { roundTo } from '../path/serialize';
import type { Matrix, Pt } from '../types';
import type { Ease, Keyframe, Layer, Prop, SplitPosition, Value } from './types';

const isKeyframes = (k: unknown): k is Keyframe[] => Array.isArray(k) && typeof k[0] === 'object' && k[0] !== null;
const isSplit = (p: Prop | SplitPosition | undefined): p is SplitPosition => (p as SplitPosition | undefined)?.s === true;
const list = (v: Value | undefined): number[] => (v === undefined ? [0] : Array.isArray(v) ? v : [v]);

export const isAnimated = (p: Prop | SplitPosition | undefined): boolean =>
  !!p && (isSplit(p) ? isKeyframes(p.x?.k) || isKeyframes(p.y?.k) : isKeyframes(p.k));

/** İlk açar kadrın (və ya statik) qiyməti. */
export const firstValue = (p: Prop | undefined): number[] => {
  if (p?.k === undefined) return [0];
  return isKeyframes(p.k) ? list(p.k[0].s) : list(p.k);
};

/** Hərəkət boyu ən böyük mütləq qiymət: ölçü və şəffaflıq sıfırdan başlaya bilər. */
export const peakValue = (p: Prop | undefined, axis = 0): number =>
  p && isKeyframes(p.k) ? Math.max(0, ...p.k.map((q) => Math.abs(list(q.s)[axis] ?? 0))) : Math.abs(firstValue(p)[axis] ?? 0);

/** Xassəni yerindəcə dəyişir; hərəkətlidirsə, bütün açar kadrları. */
export function mapProp(p: Prop | undefined, fn: (v: number, axis: number) => number) {
  if (!p || p.k === undefined) return;
  const map = (v: Value): Value => (Array.isArray(v) ? v.map((x, i) => (typeof x === 'number' ? roundTo(fn(x, i), 3) : x)) : roundTo(fn(v, 0), 3));
  if (isKeyframes(p.k)) {
    for (const q of p.k) {
      if (q.s !== undefined) q.s = map(q.s);
      if (q.e !== undefined) q.e = map(q.e);
    }
  } else p.k = map(p.k);
}

export const layerPosition = (l: Layer): Pt => {
  const { p } = l.ks;
  if (isSplit(p)) return [firstValue(p.x)[0], firstValue(p.y)[0]];
  const v = firstValue(p);
  return [v[0] ?? 0, v[1] ?? 0];
};

export function moveLayer(l: Layer, dx: number, dy: number) {
  const { p } = l.ks;
  if (!p) l.ks.p = { a: 0, k: [dx, dy, 0] };
  else if (isSplit(p)) {
    mapProp(p.x, (v) => v + dx);
    mapProp(p.y, (v) => v + dy);
  } else mapProp(p, (v, i) => (i === 0 ? v + dx : i === 1 ? v + dy : v));
}

export function scaleLayer(l: Layer, k: number) {
  l.ks.s ??= { a: 0, k: [100, 100, 100] };
  mapProp(l.ks.s, (v, i) => (i < 2 ? v * k : v));
}

/** 3D qatlarda dönmə `rz` sahəsindədir. */
export const rotationKey = (l: Layer): 'r' | 'rz' => (!l.ks.r && l.ks.rz ? 'rz' : 'r');

export function rotateLayer(l: Layer, degrees: number) {
  const key = rotationKey(l);
  l.ks[key] ??= { a: 0, k: 0 };
  mapProp(l.ks[key], (v) => v + degrees);
}

export function setLayerOpacity(l: Layer, value: number) {
  l.ks.o ??= { a: 0, k: 100 };
  const peak = peakValue(l.ks.o);
  mapProp(l.ks.o, (v) => (peak ? Math.min(100, (v * value) / peak) : value));
}

/** Kubik yumşalma: x-ə uyğun y (0–1). */
function ease(o: Ease | undefined, i: Ease | undefined, x: number, axis: number): number {
  if (!o || !i) return x;
  const at = (v: Value) => list(v)[axis] ?? list(v)[0];
  const [x1, y1, x2, y2] = [at(o.x), at(o.y), at(i.x), at(i.y)];
  const curve = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let n = 0; n < 24; n++) {
    const mid = (lo + hi) / 2;
    if (curve(x1, x2, mid) < x) lo = mid;
    else hi = mid;
  }
  return curve(y1, y2, (lo + hi) / 2);
}

/** Xassənin verilən kadrdakı qiyməti. */
export function valueAt(p: Prop | undefined, frame: number, axis = 0, fallback = 0): number {
  if (!p || p.k === undefined) return fallback;
  if (!isKeyframes(p.k)) return list(p.k)[axis] ?? fallback;
  const keys = p.k;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= frame) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const from = list(a.s ?? keys[i - 1]?.e)[axis] ?? fallback;
  if (!b || a.h === 1 || frame <= a.t) return from;
  const to = list(a.e ?? b.s)[axis] ?? from;
  return from + (to - from) * ease(a.o, a.i, (frame - a.t) / (b.t - a.t), axis);
}

/** Qatın öz matrisinin xətti hissəsi (yerdəyişmə və lövbər sürüşməyə təsir etmir). */
function layerLinear(l: Layer, frame: number): Matrix {
  const rad = Math.PI / 180;
  const { ks } = l;
  const skew = valueAt(ks.sk, frame) * rad;
  const axis = valueAt(ks.sa, frame) * rad;
  const s = scale(valueAt(ks.s, frame, 0, 100) / 100, valueAt(ks.s, frame, 1, 100) / 100);
  const k = skew ? multiply(rotate(-axis), multiply([1, 0, Math.tan(-skew), 1, 0, 0], rotate(axis))) : IDENTITY;
  return multiply(rotate(valueAt(ks[rotationKey(l)], frame) * rad), multiply(k, s));
}

/** Bütün `parent` zəncirinin birləşmiş xətti matrisi. */
export function parentMatrix(layers: Layer[], index: number, frame: number): Matrix {
  let m = IDENTITY;
  const seen = new Set<Layer>([layers[index]]);
  let l: Layer | undefined = layers[index];
  while (l?.parent !== undefined) {
    const id: number = l.parent;
    l = layers.find((x) => x.ind === id);
    if (!l || seen.has(l)) break;
    seen.add(l);
    m = multiply(layerLinear(l, frame), m);
  }
  return m;
}

/** Ekrandakı sürüşməni qatın öz valideyninin koordinatlarına çevirir. */
export function toParentSpace(m: Matrix, dx: number, dy: number): Pt {
  const det = m[0] * m[3] - m[1] * m[2];
  if (Math.abs(det) < 1e-9) return [dx, dy];
  return apply([m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, 0, 0], dx, dy);
}

/** `k` açarındakı kadrların vaxtını sürüşdürür. */
function shiftKeyframes(value: unknown, frames: number) {
  if (!value || typeof value !== 'object') return;
  for (const [key, v] of Object.entries(value)) {
    if (key === 'k' && isKeyframes(v)) for (const q of v) if (typeof q.t === 'number') q.t += frames;
    shiftKeyframes(v, frames);
  }
}

/**
 * Qatı zaman xəttində sürüşdürür. Açar kadrlar kompozisiya vaxtı ilə yazılır,
 * ona görə `ip`, `op`, `st` ilə birlikdə onlar da sürüşməlidir, yoxsa hərəkət yerində qalar.
 */
export function shiftLayer(l: Layer, frames: number) {
  l.ip += frames;
  l.op += frames;
  l.st = (l.st ?? 0) + frames;
  shiftKeyframes(l, frames);
}
