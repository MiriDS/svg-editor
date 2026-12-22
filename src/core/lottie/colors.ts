import type { Asset, Layer, Prop, Shape } from './types';

type Visit = (values: number[], start: number) => void;

export const hexToUnit = (hex: string): number[] =>
  [1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * 1000) / 1000);

/** Bəzi fayllarda rəng 0–1, bəzilərində 0–255 aralığındadır. */
const isBytes = (a: number[], i: number) => Math.max(a[i], a[i + 1], a[i + 2]) > 1;

export const unitToHex = (a: number[], i = 0): string => {
  const k = isBytes(a, i) ? 1 : 255;
  return '#' + [0, 1, 2].map((j) => Math.max(0, Math.min(255, Math.round(a[i + j] * k) || 0)).toString(16).padStart(2, '0')).join('');
};

const frames = (p: Prop | undefined, fn: (values: number[]) => void) => {
  const k = p?.k as unknown;
  if (!Array.isArray(k)) return;
  if (typeof k[0] === 'number') return fn(k as number[]);
  for (const q of k as { s?: unknown; e?: unknown }[]) {
    if (Array.isArray(q?.s)) fn(q.s as number[]);
    if (Array.isArray(q?.e)) fn(q.e as number[]);
  }
};

/** Qatlardakı bütün rəngləri gəzir; massivlər yerindəcə dəyişdirilə bilər. */
function walkColors(layers: Layer[], assets: Asset[], visit: Visit) {
  const seen = new Set<string>();
  const shapes = (list: Shape[] | undefined) => {
    for (const s of list ?? []) {
      if (s.ty === 'gr') shapes(s.it);
      else if (s.ty === 'fl' || s.ty === 'st') frames(s.c as Prop, (v) => visit(v, 0));
      else if ((s.ty === 'gf' || s.ty === 'gs') && s.g)
        frames(s.g.k, (v) => {
          for (let i = 0; i < s.g!.p; i++) visit(v, i * 4 + 1);
        });
    }
  };
  const layer = (l: Layer) => {
    if (l.ty === 4) shapes(l.shapes);
    else if (l.ty === 1 && /^#[0-9a-f]{6}$/i.test(l.sc ?? '')) {
      const v = hexToUnit(l.sc!);
      const before = unitToHex(v);
      visit(v, 0);
      if (unitToHex(v) !== before) l.sc = unitToHex(v);
    } else if (l.ty === 5) {
      for (const q of l.t?.d?.k ?? []) {
        if (Array.isArray(q.s?.fc)) visit(q.s.fc, 0);
        if (Array.isArray(q.s?.sc)) visit(q.s.sc, 0);
      }
    } else if (l.ty === 0 && l.refId && !seen.has(l.refId)) {
      seen.add(l.refId);
      assets.find((a) => a.id === l.refId)?.layers?.forEach(layer);
    }
  };
  layers.forEach(layer);
}

export function collectColors(layers: Layer[], assets: Asset[] = []): string[] {
  const out = new Set<string>();
  walkColors(layers, assets, (v, i) => out.add(unitToHex(v, i)));
  return [...out];
}

export function replaceColor(layers: Layer[], assets: Asset[] = [], from: string, to: string) {
  walkColors(layers, assets, (v, i) => {
    if (unitToHex(v, i) !== from) return;
    const bytes = isBytes(v, i);
    hexToUnit(to).forEach((c, j) => (v[i + j] = bytes ? Math.round(c * 255) : c));
  });
}
