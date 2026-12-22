import type { Pointer } from './tools/types';

/** Göstəricinin altındakı ən üst fiqurun id-si. */
export function hitNode(p: Pick<Pointer, 'clientX' | 'clientY'>): string | null {
  for (const e of document.elementsFromPoint(p.clientX, p.clientY)) {
    const id = e.getAttribute('data-id');
    if (id) return id;
  }
  return null;
}

/** Ən yaxın üst elementdən `data-*` oxuyur: böyük toxunma sahələri tutacağın içindədir. */
export const dataOf = (p: Pointer, name: string) => p.target.closest(`[data-${name}]`)?.getAttribute(`data-${name}`) ?? null;
