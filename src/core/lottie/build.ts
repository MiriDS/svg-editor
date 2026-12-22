import { az } from '../../i18n/az';
import { boxCenter, nodeBox } from '../node';
import { r2, roundTo } from '../path/serialize';
import { dashArray, gradientPoints } from '../svg/anim';
import type { Anim, Doc, PathNode, Pt, Seg } from '../types';
import { hexToUnit } from './colors';
import type { Ease, Keyframe, Layer, Lottie, Prop, Shape, Value } from './types';

export const FPS = 60;

type Round = (v: number) => number;
type Easing = { o: Ease; i: Ease };
type Frame = [at: number, value: number[]];

const still = (k: Value): Prop => ({ a: 0, k });
const EASE_IN_OUT: Easing = { o: { x: [0.42], y: [0] }, i: { x: [0.58], y: [1] } };
const LINEAR: Easing = { o: { x: [0.333], y: [0.333] }, i: { x: [0.667], y: [0.667] } };

interface Contour {
  v: Pt[];
  i: Pt[];
  o: Pt[];
  c: boolean;
}

/** M/L/C/Z → Lottie konturları: tutacaqlar nöqtəyə nisbətən yazılır. */
export function toLottiePaths(segs: Seg[], round: Round = (v) => v): Shape[] {
  const out: Contour[] = [];
  let cur: Contour | null = null;
  const begin = (p: Pt) => (cur = { v: [p], i: [[0, 0]], o: [[0, 0]], c: false });
  const flush = () => {
    if (cur && cur.v.length > 1) {
      const n = cur.v.length - 1;
      if (Math.hypot(cur.v[n][0] - cur.v[0][0], cur.v[n][1] - cur.v[0][1]) < 1e-3) {
        // Başlanğıcla üst-üstə düşən son nöqtə artıqdır.
        cur.i[0] = cur.i[n];
        cur.v.pop();
        cur.i.pop();
        cur.o.pop();
        cur.c = true;
      }
      out.push(cur);
    }
    cur = null;
  };
  for (const s of segs) {
    if (s[0] === 'M') {
      flush();
      begin([s[1], s[2]]);
    } else if (s[0] === 'Z') {
      if (!cur) continue;
      const c: Contour = cur;
      const start = c.v[0];
      c.c = true;
      flush();
      begin([...start]);
    } else if (cur) {
      const c: Contour = cur;
      const p = c.v[c.v.length - 1];
      if (s[0] === 'C') {
        c.o[c.o.length - 1] = [s[1] - p[0], s[2] - p[1]];
        c.v.push([s[5], s[6]]);
        c.i.push([s[3] - s[5], s[4] - s[6]]);
      } else {
        c.v.push([s[1], s[2]]);
        c.i.push([0, 0]);
      }
      c.o.push([0, 0]);
    }
  }
  flush();
  const r = (a: Pt[]) => a.map((p) => p.map(round));
  return out.map((q, n) => ({ ty: 'sh', nm: `${az.names.path} ${n + 1}`, ks: { a: 0, k: { i: r(q.i), o: r(q.o), v: r(q.v), c: q.c } } }));
}

const whole = (v: number) => Math.abs(v - Math.round(v)) < 1e-3;
const MAX_SECONDS = 24;

/** Bütün döngülərin fasiləsiz bağlandığı ən qısa müddət, saniyə. */
export function loopDuration(anims: Anim[]): number {
  const min = Math.max(1, ...anims.map((a) => a.delay + a.duration));
  const loops = anims.filter((a) => a.loop);
  if (!loops.length) return min;
  const longest = loops.reduce((a, b) => (b.duration > a.duration ? b : a));
  // Əvvəlcə hər döngünün tam dövrdə bitdiyi an axtarılır, sonra yalnız dövrlərin ortaq bölünəni.
  for (const delayed of [true, false]) {
    const offset = (a: Anim) => (delayed ? a.delay : 0);
    for (let k = Math.ceil((min - offset(longest)) / longest.duration - 1e-6); ; k++) {
      const d = offset(longest) + k * longest.duration;
      if (d > MAX_SECONDS) break;
      if (loops.every((a) => whole((d - offset(a)) / a.duration))) return d;
    }
  }
  return min;
}

/** Hazır fiqurlardan (mətn əvvəlcədən kontura çevrilir) Lottie yaradır. */
export function buildLottie(doc: Doc, all: PathNode[], options: { precision?: number; animation?: boolean } = {}): Lottie {
  const { animation = true, precision = 2 } = options;
  const round: Round = (v) => roundTo(v, Math.max(1, precision));
  const nodes = all.filter((n) => !n.hidden);
  const duration = loopDuration(animation ? nodes.flatMap((n) => n.anim ?? []) : []);
  const op = Math.max(1, Math.round(duration * FPS));

  const keyframes = (a: Anim, points: Frame[], easing: Easing, dimensions = 1): Prop => {
    const out: Keyframe[] = [];
    // Gecikmə dövrə bölünmürsə, döngü sıfırdan əvvəl başlayır ki, son kadr ilk kadra bağlansın.
    const wraps = a.loop && !whole((duration - a.delay) / a.duration) && whole(duration / a.duration);
    const first = wraps ? -Math.ceil(a.delay / a.duration) : 0;
    for (let cycle = first; ; cycle++) {
      const start = a.delay + cycle * a.duration;
      if (cycle > first && (!a.loop || start >= duration - 1e-6)) break;
      points.forEach(([at, value], i) => {
        const previous = out[out.length - 1];
        if (previous && !i) {
          // Dövrün əvvəli əvvəlki dövrün sonu ilə eyni andadır.
          if (String(previous.s) !== String(value)) out.push({ t: previous.t + 0.01, s: value });
          return;
        }
        out.push({ t: roundTo((start + at * a.duration) * FPS, 2), s: value });
      });
    }
    const spread = (e: Ease): Ease =>
      dimensions === 1 ? e : { x: Array(dimensions).fill((e.x as number[])[0]), y: Array(dimensions).fill((e.y as number[])[0]) };
    out.slice(0, -1).forEach((k) => Object.assign(k, { o: spread(easing.o), i: spread(easing.i) }));
    return { a: 1, k: out };
  };

  const layers = nodes.map((n): Layer => {
    const b = nodeBox(n);
    const c = boxCenter(b).map(round) as Pt;
    const a = animation ? n.anim : null;
    const opacity = round(n.opacity * 100);
    const uniform = (v: number) => [v, v, 100];
    const ks: Layer['ks'] = { o: still(opacity), r: still(0), p: still([...c, 0]), a: still([...c, 0]), s: still([100, 100, 100]) };
    switch (a?.type) {
      case 'fade':
        ks.o = keyframes(a, [[0, [0]], [1, [opacity]]], EASE_IN_OUT);
        break;
      case 'pop':
        ks.s = keyframes(a, [[0, uniform(0)], [0.7, uniform(114)], [1, uniform(100)]], EASE_IN_OUT, 3);
        break;
      case 'pulse':
        ks.s = keyframes(a, [[0, uniform(100)], [0.5, uniform(108)], [1, uniform(100)]], EASE_IN_OUT, 3);
        break;
      case 'spin':
        ks.r = keyframes(a, [[0, [0]], [1, [360]]], LINEAR);
        break;
      case 'swing':
        ks.r = keyframes(a, [[0, [0]], [0.25, [7]], [0.75, [-7]], [1, [0]]], EASE_IN_OUT);
        break;
      case 'bounce':
        ks.p = keyframes(a, [[0, [...c, 0]], [0.5, [c[0], round(c[1] - b.h * 0.12), 0]], [1, [...c, 0]]], EASE_IN_OUT);
        break;
    }

    const draw = a?.type === 'draw' ? a : null;
    const paths = () => toLottiePaths(n.segs, round);
    const group = (nm: string, it: Shape[]): Shape => ({
      ty: 'gr',
      nm,
      it: [...it, { ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) }],
    });
    const rule = n.fillRule === 'evenodd' ? 2 : 1;
    const fillOpacity = draw ? keyframes(draw, [[0, [0]], [0.65, [0]], [1, [100]]], EASE_IN_OUT) : still(100);
    const shapes: Shape[] = [];

    if (n.stroke !== 'none' && n.strokeWidth > 0) {
      const contours = paths();
      const dash = dashArray(n);
      const trim: Shape[] = draw
        ? [{ ty: 'tm', s: still(0), e: keyframes(draw, [[0, [0]], [1, [100]]], EASE_IN_OUT), o: still(0), m: contours.length > 1 ? 2 : 1 }]
        : [];
      const stroke: Shape = {
        ty: 'st',
        nm: az.names.path,
        c: still([...hexToUnit(n.stroke), 1]),
        o: still(100),
        w: still(roundTo(n.strokeWidth, 2)),
        lc: { butt: 1, round: 2, square: 3 }[n.cap],
        lj: { miter: 1, round: 2, bevel: 3 }[n.join],
        ml: 4,
        ...(dash && {
          d: [
            { n: 'd', nm: 'dash', v: still(dash[0]) },
            { n: 'g', nm: 'gap', v: still(dash[1]) },
            { n: 'o', nm: 'offset', v: still(0) },
          ],
        }),
      };
      shapes.push(group(az.names.path, [...contours, ...trim, stroke]));
    }
    const g = n.gradient;
    if (g) {
      const q = gradientPoints(g);
      const linear = g.type === 'linear';
      shapes.push(
        group(az.names.fill, [
          ...paths(),
          {
            ty: 'gf',
            nm: az.names.gradient,
            o: fillOpacity,
            r: rule,
            t: linear ? 1 : 2,
            s: still(linear ? [round(b.x + q.x1 * b.w), round(b.y + q.y1 * b.h)] : c),
            e: still(linear ? [round(b.x + q.x2 * b.w), round(b.y + q.y2 * b.h)] : [round(c[0] + (b.w + b.h) / 4), c[1]]),
            g: { p: 2, k: still([0, ...hexToUnit(g.from), 1, ...hexToUnit(g.to)]) },
          },
        ]),
      );
    } else if (n.fill !== 'none')
      shapes.push(group(az.names.fill, [...paths(), { ty: 'fl', nm: az.names.fill, c: still([...hexToUnit(n.fill), 1]), o: fillOpacity, r: rule }]));

    return { ddd: 0, ty: 4, nm: n.name, sr: 1, ks, ao: 0, shapes, ip: 0, op, st: 0, bm: 0 };
  });
  layers.reverse();
  if (doc.bg) {
    const center = [doc.w / 2, doc.h / 2, 0];
    layers.push({
      ddd: 0, ty: 1, nm: az.names.background, sr: 1, ao: 0,
      ks: { o: still(100), r: still(0), p: still(center), a: still(center), s: still([100, 100, 100]) },
      sw: doc.w, sh: doc.h, sc: doc.bg, ip: 0, op, st: 0, bm: 0,
    });
  }
  layers.forEach((l, i) => (l.ind = i + 1));
  return { v: '5.7.0', fr: FPS, ip: 0, op, w: r2(doc.w), h: r2(doc.h), nm: doc.name || az.names.animation, ddd: 0, assets: [], layers };
}
