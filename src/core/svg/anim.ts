import { r2, roundTo } from '../path/serialize';
import type { Anim, AnimType, BaseNode, Gradient } from '../types';

export const KEYFRAMES: Record<AnimType, string> = {
  draw: 'from{stroke-dashoffset:1;fill-opacity:0}65%{fill-opacity:0}to{stroke-dashoffset:0;fill-opacity:1}',
  fade: 'from{opacity:0}',
  pop: 'from{transform:scale(0)}70%{transform:scale(1.14)}to{transform:scale(1)}',
  pulse: '50%{transform:scale(1.08)}',
  spin: 'to{transform:rotate(360deg)}',
  swing: '25%{transform:rotate(7deg)}75%{transform:rotate(-7deg)}',
  bounce: '50%{transform:translateY(-12%)}',
};
export const ANIM_TYPES = Object.keys(KEYFRAMES) as AnimType[];

export const keyframesCss = (types: AnimType[]) => types.map((t) => `@keyframes dy-${t}{${KEYFRAMES[t]}}`).join('');

const timing = (a: Anim) =>
  `dy-${a.type} ${a.duration}s ${a.type === 'spin' ? 'linear' : 'ease-in-out'} ${a.delay}s ${a.loop ? 'infinite' : 1} both`;

/** Animasiyanın CSS xassələri: həm lövhədə, həm exportda eyni mənbədən. */
export const animStyle = (a: Anim): Record<string, string> => ({
  animation: timing(a),
  'transform-box': 'fill-box',
  'transform-origin': 'center',
  ...(a.type === 'draw' ? { 'stroke-dasharray': '1' } : {}),
});

/** `animStyle` yazdığını geri oxuyur ki, endirilən fayl animasiyası ilə açılsın. */
export function parseAnim(value: string | undefined): Anim | null {
  const m = /^dy-(\w+) ([\d.]+)s \S+ ([\d.]+)s (infinite|1) both$/.exec(value ?? '');
  if (!m || !(m[1] in KEYFRAMES)) return null;
  return { type: m[1] as AnimType, duration: +m[2], delay: +m[3], loop: m[4] === 'infinite' };
}

/** Xətti qradiyentin uçları, fiqurun çərçivəsinə nisbətən (0–1). */
export function gradientPoints(g: Gradient) {
  const a = (g.angle * Math.PI) / 180;
  const c = Math.cos(a) / 2;
  const s = Math.sin(a) / 2;
  const [x1, y1, x2, y2] = [0.5 - c, 0.5 - s, 0.5 + c, 0.5 + s].map((v) => roundTo(v, 4));
  return { x1, y1, x2, y2 };
}

export function dashArray(n: Pick<BaseNode, 'dash' | 'strokeWidth'>): [number, number] | null {
  if (!n.dash) return null;
  const [on, off] = n.dash === 1 ? [0.01, 2] : [3, 2.2];
  return [r2(n.strokeWidth * on), r2(n.strokeWidth * off)];
}
