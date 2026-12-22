import type { Pt, Seg } from '../types';

/** Ramer–Douglas–Peucker. Rekursiya yox, yığın: uzun cizgidə çağırış yığını dolmasın. */
export function simplifyPoints(points: Pt[], tolerance: number): Pt[] {
  if (points.length < 3) return points;
  const keep = new Set([0, points.length - 1]);
  const stack: Pt[] = [[0, points.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop()!;
    const a = points[from];
    const b = points[to];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let far = 0;
    let index = 0;
    for (let i = from + 1; i < to; i++) {
      const p = points[i];
      const dist = len < 1e-6
        ? Math.hypot(p[0] - a[0], p[1] - a[1])
        : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len;
      if (dist > far) {
        far = dist;
        index = i;
      }
    }
    if (far > tolerance) {
      keep.add(index);
      stack.push([from, index], [index, to]);
    }
  }
  return points.filter((_, i) => keep.has(i));
}

/** Nöqtələrdən keçən hamar əyri (Catmull–Rom → Bezye). */
export function smoothCurve(points: Pt[]): Seg[] {
  const out: Seg[] = [['M', ...points[0]]];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i - 1] ?? points[i];
    const b = points[i];
    const c = points[i + 1];
    const d = points[i + 2] ?? c;
    out.push(['C', b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]]);
  }
  return out;
}
