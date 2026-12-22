import type { Box, Pt, Seg } from '../types';

/** Kubik Bezyenin bir ox üzrə daxili ekstremumlarının t qiymətləri. */
function extrema(p0: number, p1: number, p2: number, p3: number): number[] {
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = p1 - p0;
  let ts: number[] = [];
  if (Math.abs(a) < 1e-9) {
    if (Math.abs(b) > 1e-9) ts = [-c / b];
  } else {
    const disc = b * b - 4 * a * c;
    if (disc >= 0) ts = [(-b + Math.sqrt(disc)) / 2 / a, (-b - Math.sqrt(disc)) / 2 / a];
  }
  return ts.filter((t) => t > 0 && t < 1);
}

const bezier = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
};

export function boxOfPoints(points: Iterable<Pt>): Box {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return x0 > x1 ? { x: 0, y: 0, w: 0, h: 0 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function segsBox(segs: Seg[]): Box {
  const pts: Pt[] = [];
  let x = 0;
  let y = 0;
  let start: Pt = [0, 0];
  for (const s of segs) {
    if (s[0] === 'Z') {
      [x, y] = start;
      continue;
    }
    if (s[0] === 'C') {
      for (const t of [...extrema(x, s[1], s[3], s[5]), ...extrema(y, s[2], s[4], s[6])])
        pts.push([bezier(x, s[1], s[3], s[5], t), bezier(y, s[2], s[4], s[6], t)]);
      x = s[5];
      y = s[6];
    } else {
      x = s[1];
      y = s[2];
      if (s[0] === 'M') start = [x, y];
    }
    pts.push([x, y]);
  }
  return boxOfPoints(pts);
}

export function unionBoxes(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  return boxOfPoints(boxes.flatMap((b): Pt[] => [[b.x, b.y], [b.x + b.w, b.y + b.h]]));
}
