import type { Layer } from './types';

export type Issue = 'expression' | 'effect' | 'mask' | 'threeD' | 'image' | 'type';

/** İfadə: hər hansı xassənin mətn tipli `x` sahəsi. */
const hasExpression = (v: unknown): boolean =>
  !!v && typeof v === 'object' &&
  (Array.isArray(v) ? v.some(hasExpression) : Object.entries(v).some(([k, q]) => (k === 'x' && typeof q === 'string') || hasExpression(q)));

/** Qatda redaktə olunmayan, amma faylda saxlanan hissələr. */
export function layerIssues(l: Layer): Issue[] {
  const out: Issue[] = [];
  if (hasExpression(l)) out.push('expression');
  if (l.ef?.length) out.push('effect');
  if (l.masksProperties?.length || l.tt || l.td) out.push('mask');
  if (l.ddd) out.push('threeD');
  if (l.ty === 2) out.push('image');
  if (l.ty > 5) out.push('type');
  return out;
}
