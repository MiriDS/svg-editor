import type { Pt, Seg } from '../types';

/** Düyün redaktəsi: hamısı yeni massiv qaytarır, giriş dəyişmir. */

export const endOf = (s: Seg): Pt => (s[0] === 'Z' ? [0, 0] : s[0] === 'C' ? [s[5], s[6]] : [s[1], s[2]]);

/** i nöqtəsinin alt konturu: ilk (M) və son (Z-dən əvvəlki) seqmentin indeksi. */
function subpath(segs: Seg[], i: number): { first: number; last: number; closed: boolean } {
  let first = i;
  let last = i;
  while (first > 0 && segs[first][0] !== 'M') first--;
  while (last < segs.length - 1 && segs[last + 1][0] !== 'M' && segs[last + 1][0] !== 'Z') last++;
  return { first, last, closed: segs[last + 1]?.[0] === 'Z' };
}

/** Qapalı konturda üst-üstə düşən ilk və son nöqtə bir düyün sayılır. */
export function twins(segs: Seg[], i: number): number[] {
  const { first, last, closed } = subpath(segs, i);
  const other = i === first ? last : i === last ? first : -1;
  if (!closed || other < 0 || other === i) return [i];
  const a = endOf(segs[i]);
  const b = endOf(segs[other]);
  return Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01 ? [i, other] : [i];
}

export interface Anchor {
  index: number;
  x: number;
  y: number;
}

/** Redaktə olunan düyünlər, əkizlər bir dəfə. */
export const anchors = (segs: Seg[]): Anchor[] =>
  segs.flatMap((s, index) => {
    if (s[0] === 'Z' || twins(segs, index).some((j) => j < index)) return [];
    const [x, y] = endOf(s);
    return [{ index, x, y }];
  });

export function moveAnchor(segs: Seg[], i: number, dx: number, dy: number): Seg[] {
  const out = segs.map((s) => [...s] as Seg);
  for (const j of twins(segs, i)) {
    const s = out[j];
    if (s[0] === 'C') {
      s[3] += dx;
      s[4] += dy;
      s[5] += dx;
      s[6] += dy;
    } else if (s[0] !== 'Z') {
      s[1] += dx;
      s[2] += dy;
    }
    const next = out[j + 1];
    if (next?.[0] === 'C') {
      next[1] += dx;
      next[2] += dy;
    }
  }
  return out;
}

/** which: 1, seqmentin birinci tutacağı; 2, ikinci. */
export function moveHandle(segs: Seg[], i: number, which: 1 | 2, dx: number, dy: number): Seg[] {
  return segs.map((s, k): Seg => {
    if (k !== i || s[0] !== 'C') return s;
    return which === 1 ? ['C', s[1] + dx, s[2] + dy, s[3], s[4], s[5], s[6]] : ['C', s[1], s[2], s[3] + dx, s[4] + dy, s[5], s[6]];
  });
}

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Seqmenti t nöqtəsində Casteljau üsulu ilə bölür, forma dəyişmir. */
export function splitSeg(from: Pt, s: Seg, t: number): [Seg, Seg] {
  if (s[0] !== 'C') return [['L', ...lerp(from, endOf(s), t)], s];
  const p1: Pt = [s[1], s[2]];
  const p2: Pt = [s[3], s[4]];
  const p3: Pt = [s[5], s[6]];
  const a = lerp(from, p1, t);
  const m = lerp(p1, p2, t);
  const e = lerp(p2, p3, t);
  const f = lerp(a, m, t);
  const g = lerp(m, e, t);
  return [
    ['C', ...a, ...f, ...lerp(f, g, t)],
    ['C', ...g, ...e, ...p3],
  ];
}

/** Kontura ən yaxın yerdə düyün əlavə edir; nöqtə `tolerance`-dən uzaqdırsa null. */
export function insertPoint(segs: Seg[], x: number, y: number, tolerance: number): { segs: Seg[]; index: number } | null {
  let best = tolerance;
  let hit: { index: number; t: number; from: Pt; seg: Seg } | null = null;
  let from: Pt = [0, 0];
  let start: Pt = [0, 0];
  segs.forEach((s, index) => {
    // Z-nin çəkdiyi düz xətt də bölünə bilər.
    const seg: Seg = s[0] === 'Z' ? ['L', ...start] : s;
    if (seg[0] !== 'M') {
      for (let t = 0.03; t < 0.98; t += 0.02) {
        const [px, py] = endOf(splitSeg(from, seg, t)[0]);
        const dist = Math.hypot(px - x, py - y);
        if (dist < best) {
          best = dist;
          hit = { index, t, from, seg };
        }
      }
    }
    if (s[0] === 'M') start = endOf(s);
    from = endOf(seg);
  });
  if (!hit) return null;
  const { index, t, from: a, seg } = hit as { index: number; t: number; from: Pt; seg: Seg };
  const [first, second] = splitSeg(a, seg, t);
  const tail: Seg[] = segs[index][0] === 'Z' ? [first, ['Z']] : [first, second];
  return { segs: [...segs.slice(0, index), ...tail, ...segs.slice(index + 1)], index };
}

/** Düyünü silir. Alt konturda iki nöqtədən az qalırsa, onu bütövlükdə atır; heç nə qalmasa []. */
export function deletePoint(segs: Seg[], i: number): Seg[] {
  const { first, last, closed } = subpath(segs, i);
  const pair = twins(segs, i);
  const looped = twins(segs, first).length > 1;
  const count = last - first + 1 - (looped ? 1 : 0);
  if (count <= 2) return [...segs.slice(0, first), ...segs.slice(last + 1 + (closed ? 1 : 0))];
  const out = segs.map((s) => [...s] as Seg);
  if (i === first || pair.length > 1) {
    const next = endOf(out[first + 1]);
    if (pair.length > 1) {
      // Sonuncu seqment yeni başlanğıca bağlanır.
      const from = out[first + 1];
      const end = out[last];
      out[last] = end[0] === 'C' || from[0] === 'C'
        ? ['C', ...(end[0] === 'C' ? ([end[1], end[2]] as Pt) : endOf(out[last - 1])), ...(from[0] === 'C' ? ([from[3], from[4]] as Pt) : next), ...next]
        : ['L', ...next];
    }
    out[first] = ['M', ...next];
    out.splice(first + 1, 1);
    return out;
  }
  const s = out[i];
  const next = i < last ? out[i + 1] : null;
  if (next && (s[0] === 'C' || next[0] === 'C')) {
    const c1 = s[0] === 'C' ? ([s[1], s[2]] as Pt) : endOf(out[i - 1]);
    const c2 = next[0] === 'C' ? ([next[3], next[4]] as Pt) : endOf(next);
    out[i + 1] = ['C', ...c1, ...c2, ...endOf(next)];
  }
  out.splice(i, 1);
  return out;
}

/** Düyünü hamar (tutacaqlar bir xətt üzərində) və ya künc (tutacaqsız) edir. */
export function setPointType(segs: Seg[], i: number, type: 'smooth' | 'corner'): Seg[] {
  const out = segs.map((s) => [...s] as Seg);
  const pair = twins(segs, i);
  const incoming = Math.max(...pair);
  const outgoing = Math.min(...pair) + 1;
  const drawable = (j: number) => out[j]?.[0] === 'L' || out[j]?.[0] === 'C';
  const inSeg = pair.length > 1 || drawable(i) ? incoming : -1;
  const outSeg = pair.length > 1 || i + 1 < out.length ? outgoing : -1;
  const p = endOf(out[i]);
  const before = inSeg > 0 && drawable(inSeg) ? endOf(out[inSeg - 1]) : p;
  const after = outSeg > 0 && drawable(outSeg) ? endOf(out[outSeg]) : p;
  const len = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
  const dir: Pt = type === 'smooth' ? [(after[0] - before[0]) / len, (after[1] - before[1]) / len] : [0, 0];
  if (inSeg > 0 && drawable(inSeg)) {
    const s = out[inSeg];
    const c1: Pt = s[0] === 'C' ? [s[1], s[2]] : before;
    const l = Math.hypot(p[0] - before[0], p[1] - before[1]) / 3;
    out[inSeg] = ['C', ...c1, p[0] - dir[0] * l, p[1] - dir[1] * l, ...endOf(s)];
  }
  if (outSeg > 0 && drawable(outSeg)) {
    const s = out[outSeg];
    const c2: Pt = s[0] === 'C' ? [s[3], s[4]] : after;
    const l = Math.hypot(p[0] - after[0], p[1] - after[1]) / 3;
    out[outSeg] = ['C', p[0] + dir[0] * l, p[1] + dir[1] * l, ...c2, ...endOf(s)];
  }
  return out;
}
