import { boxOfPoints, segsBox, unionBoxes } from './path/bbox';
import { apply, determinant, meanScale, multiply, rotate, transformSegs, translate } from './path/matrix';
import { parsePath } from './path/parse';
import { measureText } from './text/measure';
import type { BaseNode, Box, Matrix, Node, PathNode, Pt, TextNode } from './types';

export const DEFAULT_COLOR = '#10201E';

export const newId = () => 'n' + Math.random().toString(36).slice(2, 10);

const base = (): BaseNode => ({
  id: newId(),
  name: '',
  group: null,
  fill: DEFAULT_COLOR,
  gradient: null,
  stroke: 'none',
  strokeWidth: 2,
  cap: 'round',
  join: 'round',
  dash: 0,
  opacity: 1,
  fillRule: 'nonzero',
  hidden: false,
  locked: false,
  anim: null,
});

export const makePath = (name: string, d: string, fill: string, extra: Partial<PathNode> = {}): PathNode => ({
  ...base(),
  kind: 'path',
  name,
  fill,
  segs: parsePath(d),
  ...extra,
});

export const makeText = (text: string, extra: Partial<TextNode> = {}): TextNode => ({
  ...base(),
  kind: 'text',
  name: text,
  text,
  x: 0,
  y: 0,
  fontSize: 16,
  fontFamily: 'Inter, Arial, sans-serif',
  fontWeight: '400',
  rotation: 0,
  ...extra,
});

const ASCENT = 0.78;
const DESCENT = 0.22;

let boxes = new WeakMap<Node, Box>();
/** Şriftlər yüklənəndən sonra mətnin eni dəyişir, köhnə ölçülər etibarsızdır. */
export const resetBoxCache = () => {
  boxes = new WeakMap();
};

export function nodeBox(n: Node): Box {
  let b = boxes.get(n);
  if (!b) {
    if (n.kind === 'path') b = segsBox(n.segs);
    else {
      const w = measureText(n);
      const m = multiply(translate(n.x, n.y), rotate((n.rotation * Math.PI) / 180));
      const top = -n.fontSize * ASCENT;
      const bottom = n.fontSize * DESCENT;
      b = boxOfPoints([[0, top], [w, top], [w, bottom], [0, bottom]].map(([x, y]): Pt => apply(m, x, y)));
    }
    boxes.set(n, b);
  }
  return b;
}

export const nodesBox = (nodes: Node[]) => unionBoxes(nodes.map(nodeBox));

export const boxCenter = (b: Box): Pt => [b.x + b.w / 2, b.y + b.h / 2];

export function transformNode<T extends Node>(n: T, m: Matrix, scaleStroke = false): T {
  const k = meanScale(m);
  const strokeWidth = scaleStroke ? n.strokeWidth * k : n.strokeWidth;
  if (n.kind === 'path') return { ...n, segs: transformSegs(n.segs, m), strokeWidth };
  const fontSize = Math.max(0.5, n.fontSize * k);
  if (determinant(m) < 0) {
    // Mətn güzgü kimi çevrilmir: oxunaqlı qalır, yalnız mərkəzi köçür.
    const resized = { ...n, fontSize, strokeWidth };
    const [tx, ty] = apply(m, ...boxCenter(nodeBox(n)));
    const [cx, cy] = boxCenter(nodeBox(resized));
    return { ...resized, x: n.x + tx - cx, y: n.y + ty - cy };
  }
  const [x, y] = apply(m, n.x, n.y);
  return { ...n, x, y, strokeWidth, fontSize, rotation: n.rotation + (Math.atan2(m[1], m[0]) * 180) / Math.PI };
}

/** Lövhədə tutulmamış qrup adı: «Qrup 3». */
export function freeGroupName(base: string, nodes: Pick<Node, 'group'>[]): string {
  const used = new Set(nodes.map((n) => n.group));
  for (let i = 1; ; i++) if (!used.has(`${base} ${i}`)) return `${base} ${i}`;
}

/** Hər qrupun üzvlərini yan-yana saxlayır: qrup ən üstdəki üzvünün yerində toplanır. */
export function gatherGroups(nodes: Node[]): Node[] {
  const members = new Map<string, Node[]>();
  for (const n of nodes) if (n.group) members.set(n.group, [...(members.get(n.group) ?? []), n]);
  return nodes.flatMap((n) => {
    if (!n.group) return [n];
    const all = members.get(n.group)!;
    return all[all.length - 1] === n ? all : [];
  });
}
