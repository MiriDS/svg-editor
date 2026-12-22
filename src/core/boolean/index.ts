import { parsePath } from '../path/parse';
import { segsBox } from '../path/bbox';
import { toPath } from '../path/serialize';
import type { PathNode, Seg } from '../types';

export type BooleanOp = 'unite' | 'subtract' | 'intersect' | 'exclude';

async function loadPaper() {
  const paper = (await import('paper/dist/paper-core')).default;
  if (!paper.project) paper.setup(new paper.Size(1, 1));
  return paper;
}

/** Birinci (ən altdakı) fiqura qalanlarını ardıcıl tətbiq edir. Boş nəticə: []. */
export async function combine(nodes: PathNode[], op: BooleanOp): Promise<Seg[]> {
  const paper = await loadPaper();
  const items = nodes.map((n) => {
    const c = new paper.CompoundPath({ pathData: toPath(n.segs, 5), fillRule: n.fillRule, insert: false });
    for (const child of c.children) (child as paper.Path).closePath();
    return c as paper.PathItem;
  });
  const result = items.reduce((a, b) => a[op](b, { insert: false }));
  return parsePath(result.pathData ?? '');
}

/** Konturun nöqtələrini azaldır; azalmırsa null. */
export async function simplifySegs(segs: Seg[]): Promise<Seg[] | null> {
  const paper = await loadPaper();
  const c = new paper.CompoundPath({ pathData: toPath(segs, 5), insert: false });
  const { w, h } = segsBox(segs);
  for (const child of c.children) (child as paper.Path).simplify(Math.max(w, h) * 0.004);
  const out = parsePath(c.pathData);
  return out.length > 1 && out.length < segs.length ? out : null;
}
