import type { Pt, Seg } from '../types';

function arcToCubics(x1: number, y1: number, rx: number, ry: number, phi: number, large: boolean, sweep: boolean, x2: number, y2: number): Seg[] {
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (x1 === x2 && y1 === y2) return [];
  if (!rx || !ry) return [['L', x2, y2]];
  const p = (phi * Math.PI) / 180;
  const c = Math.cos(p);
  const s = Math.sin(p);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const a = c * dx + s * dy;
  const b = -s * dx + c * dy;
  const l = (a * a) / rx / rx + (b * b) / ry / ry;
  if (l > 1) {
    rx *= Math.sqrt(l);
    ry *= Math.sqrt(l);
  }
  const d = rx * rx * b * b + ry * ry * a * a;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - d) / d));
  const cx1 = (k * rx * b) / ry;
  const cy1 = (-k * ry * a) / rx;
  const cx = c * cx1 - s * cy1 + (x1 + x2) / 2;
  const cy = s * cx1 + c * cy1 + (y1 + y2) / 2;
  const t1 = Math.atan2((b - cy1) / ry, (a - cx1) / rx);
  let dt = Math.atan2((-b - cy1) / ry, (-a - cx1) / rx) - t1;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-6));
  const step = dt / n;
  const q = (4 / 3) * Math.tan(step / 4);
  const at = (u: number, v: number): Pt => [c * rx * u - s * ry * v + cx, s * rx * u + c * ry * v + cy];
  const out: Seg[] = [];
  for (let i = 0; i < n; i++) {
    const t = t1 + i * step;
    const e = t + step;
    out.push([
      'C',
      ...at(Math.cos(t) - q * Math.sin(t), Math.sin(t) + q * Math.cos(t)),
      ...at(Math.cos(e) + q * Math.sin(e), Math.sin(e) - q * Math.cos(e)),
      ...(i === n - 1 ? ([x2, y2] as Pt) : at(Math.cos(e), Math.sin(e))),
    ]);
  }
  return out;
}

const NUM = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/iy;

/**
 * SVG `d` atributunu mütləq M/L/C/Z seqmentlərinə çevirir.
 * SVG standartındakı kimi, səhvə qədər olan hissə saxlanır.
 */
export function parsePath(d: string): Seg[] {
  const out: Seg[] = [];
  let i = 0;
  let cmd = '';
  let prev = '';
  let fresh = false;
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let ctrlX = 0;
  let ctrlY = 0;

  const skip = () => {
    while (i < d.length && /[\s,]/.test(d[i])) i++;
  };
  const num = () => {
    skip();
    NUM.lastIndex = i;
    const m = NUM.exec(d);
    if (!m) throw new Error('path');
    i = NUM.lastIndex;
    return +m[0];
  };
  // Arc flaqları sıxılmış yazıla bilər: «a1 1 0 01.5.5».
  const flag = () => {
    skip();
    const c = d[i++];
    if (c !== '0' && c !== '1') throw new Error('path');
    return c === '1';
  };

  try {
    for (;;) {
      skip();
      if (i >= d.length) break;
      if (/[a-z]/i.test(d[i])) {
        cmd = d[i++];
        fresh = true;
      } else if (!fresh) {
        if (!cmd || /z/i.test(cmd)) break;
        if (cmd === 'M') cmd = 'L';
        else if (cmd === 'm') cmd = 'l';
      }
      fresh = false;
      const up = cmd.toUpperCase();
      const rel = cmd !== up;
      const X = () => num() + (rel ? x : 0);
      const Y = () => num() + (rel ? y : 0);
      if (!out.length && up !== 'M') break;

      if (up === 'Z') {
        out.push(['Z']);
        x = startX;
        y = startY;
      } else if (up === 'M' || up === 'L') {
        const p = X();
        const q = Y();
        x = p;
        y = q;
        if (up === 'M') {
          startX = x;
          startY = y;
        }
        out.push([up, x, y]);
      } else if (up === 'H') {
        x = X();
        out.push(['L', x, y]);
      } else if (up === 'V') {
        y = Y();
        out.push(['L', x, y]);
      } else if (up === 'C' || up === 'S') {
        const smooth = /[CS]/.test(prev);
        const a = up === 'C' ? X() : smooth ? 2 * x - ctrlX : x;
        const b = up === 'C' ? Y() : smooth ? 2 * y - ctrlY : y;
        ctrlX = X();
        ctrlY = Y();
        const p = X();
        const q = Y();
        out.push(['C', a, b, ctrlX, ctrlY, p, q]);
        x = p;
        y = q;
      } else if (up === 'Q' || up === 'T') {
        const smooth = /[QT]/.test(prev);
        const a = up === 'Q' ? X() : smooth ? 2 * x - ctrlX : x;
        const b = up === 'Q' ? Y() : smooth ? 2 * y - ctrlY : y;
        const p = X();
        const q = Y();
        out.push(['C', x + (2 / 3) * (a - x), y + (2 / 3) * (b - y), p + (2 / 3) * (a - p), q + (2 / 3) * (b - q), p, q]);
        ctrlX = a;
        ctrlY = b;
        x = p;
        y = q;
      } else if (up === 'A') {
        const rx = num();
        const ry = num();
        const phi = num();
        const large = flag();
        const sweep = flag();
        const p = X();
        const q = Y();
        out.push(...arcToCubics(x, y, rx, ry, phi, large, sweep, p, q));
        x = p;
        y = q;
      } else break;
      prev = up;
    }
  } catch {
    // Zədəli davam atılır, oxunan hissə qalır.
  }
  return out;
}
