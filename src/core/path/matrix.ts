import type { Matrix, Pt, Seg } from '../types';

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** a · b: əvvəlcə b, sonra a tətbiq olunur. */
export const multiply = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
];

export const apply = (m: Matrix, x: number, y: number): Pt => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];

export const translate = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];

export const scale = (sx: number, sy: number, cx = 0, cy = 0): Matrix => [sx, 0, 0, sy, cx - sx * cx, cy - sy * cy];

/** Bucaq radianladır. */
export const rotate = (angle: number, cx = 0, cy = 0): Matrix => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
};

export const determinant = (m: Matrix) => m[0] * m[3] - m[1] * m[2];

/** Matrisin orta miqyası (kontur qalınlığı və şrift ölçüsü üçün). */
export const meanScale = (m: Matrix) => Math.sqrt(Math.abs(determinant(m)));

export const transformSegs = (segs: Seg[], m: Matrix): Seg[] =>
  segs.map((s): Seg => {
    if (s[0] === 'Z') return s;
    if (s[0] === 'C') return ['C', ...apply(m, s[1], s[2]), ...apply(m, s[3], s[4]), ...apply(m, s[5], s[6])];
    return [s[0], ...apply(m, s[1], s[2])];
  });

const NUMBERS = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
export const parseNumbers = (s: string | null): number[] => (s?.match(NUMBERS) ?? []).map(Number);

export function parseTransform(value: string | null): Matrix {
  let m = IDENTITY;
  if (!value) return m;
  const rad = Math.PI / 180;
  for (const [, fn, args] of value.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const a = parseNumbers(args);
    if (!a.length) continue;
    let t = IDENTITY;
    if (fn === 'matrix' && a.length === 6) t = a as Matrix;
    else if (fn === 'translate') t = translate(a[0], a[1] ?? 0);
    else if (fn === 'scale') t = scale(a[0], a[1] ?? a[0]);
    else if (fn === 'rotate') t = rotate(a[0] * rad, a[1] ?? 0, a[2] ?? 0);
    else if (fn === 'skewX') t = [1, 0, Math.tan(a[0] * rad), 1, 0, 0];
    else if (fn === 'skewY') t = [1, Math.tan(a[0] * rad), 0, 1, 0, 0];
    m = multiply(m, t);
  }
  return m;
}
