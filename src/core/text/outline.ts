import { multiply, rotate, transformSegs, translate, scale } from '../path/matrix';
import { parsePath } from '../path/parse';
import type { Node, PathNode, Seg, TextNode } from '../types';

type Glyph = [advance: number, path: string];
export type GlyphTable = Record<string, Record<string, Glyph>>;

let table: Promise<GlyphTable> | null = null;

/** Inter konturları (280 KB) yalnız lazım olanda yüklənir. */
export const loadGlyphs = (): Promise<GlyphTable> =>
  (table ??= import('./inter-glyphs.json').then(
    (m) => m.default as unknown as GlyphTable,
    (e) => {
      table = null;
      throw e;
    },
  ));

/** Mətni Inter konturlarına çevirir. Görünən hərf yoxdursa null. */
export function outlineText(n: TextNode, glyphs: GlyphTable): PathNode | null {
  const w = parseInt(n.fontWeight) || 400;
  const font = glyphs[w >= 700 ? 800 : w >= 500 ? 600 : 400];
  const k = n.fontSize / 1000;
  const m = multiply(translate(n.x, n.y), multiply(rotate((n.rotation * Math.PI) / 180), scale(k, k)));
  const segs: Seg[] = [];
  let x = 0;
  for (const ch of n.text) {
    const [advance, d] = font[ch] ?? font['?'];
    if (d) segs.push(...transformSegs(parsePath(d), multiply(m, translate(x, 0))));
    x += advance;
  }
  if (!segs.length) return null;
  const { text, x: _x, y: _y, fontSize: _s, fontFamily: _f, fontWeight: _w, rotation: _r, ...rest } = n;
  return { ...rest, kind: 'path', name: text, segs };
}

/** Bütün mətnləri kontura çevirir; kontursuz qalan (boş) mətnlər düşür. */
export const outlineAll = (nodes: Node[], glyphs: GlyphTable): PathNode[] =>
  nodes.flatMap((n) => (n.kind === 'path' ? [n] : (outlineText(n, glyphs) ?? [])));
