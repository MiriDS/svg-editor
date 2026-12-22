import type { Seg } from '../types';

export const roundTo = (n: number, precision: number) => {
  const f = 10 ** precision;
  const v = Math.round(n * f) / f;
  return Object.is(v, -0) ? 0 : v;
};

/** İki onluğa yuvarlaqlaşdırma: interfeysdə göstərilən bütün rəqəmlər üçün. */
export const r2 = (n: number) => roundTo(n, 2);

const join = (values: number[], compact: boolean) =>
  values
    .map((v) => (compact ? String(v).replace(/^(-?)0\./, '$1.') : String(v)))
    .reduce((s, v) => s + (s && !(compact && v[0] === '-') ? ' ' : '') + v, '');

/** `compact`: nisbi əmrlər, H/V və artıq sıfırların atılması ilə ən qısa yazılış. */
export function toPath(segs: Seg[], precision = 3, compact = false): string {
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let out = '';
  for (const s of segs) {
    if (s[0] === 'Z') {
      out += 'Z';
      cx = sx;
      cy = sy;
      continue;
    }
    const abs = (s.slice(1) as number[]).map((v) => roundTo(v, precision));
    let text = s[0] + join(abs, compact);
    if (compact) {
      const rel = abs.map((v, i) => roundTo(v - (i % 2 ? cy : cx), precision));
      let short = s[0].toLowerCase() + join(rel, true);
      if (s[0] === 'L' && !rel[1]) {
        text = 'H' + join([abs[0]], true);
        short = 'h' + join([rel[0]], true);
      } else if (s[0] === 'L' && !rel[0]) {
        text = 'V' + join([abs[1]], true);
        short = 'v' + join([rel[1]], true);
      }
      if (short.length < text.length) text = short;
    }
    out += text;
    cx = abs[abs.length - 2];
    cy = abs[abs.length - 1];
    if (s[0] === 'M') {
      sx = cx;
      sy = cy;
    }
  }
  return out;
}
