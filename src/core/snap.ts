import { nodeBox } from './node';
import type { Box, Doc, Node } from './types';

export interface SnapLines {
  x: number[];
  y: number[];
}

/** Lövhənin və hərəkət etməyən fiqurların kənar və mərkəz xətləri. */
export function snapLines(doc: Pick<Doc, 'w' | 'h'>, others: Node[]): SnapLines {
  const x = [0, doc.w / 2, doc.w];
  const y = [0, doc.h / 2, doc.h];
  for (const n of others) {
    const b = nodeBox(n);
    x.push(b.x, b.x + b.w / 2, b.x + b.w);
    y.push(b.y, b.y + b.h / 2, b.y + b.h);
  }
  return { x, y };
}

/** Kənar və ya mərkəzin ən yaxın xəttə olan məsafəsi; həddən uzaqdırsa null. */
function nearest(start: number, size: number, lines: number[], threshold: number): { delta: number; line: number } | null {
  let best: { delta: number; line: number } | null = null;
  for (const at of [start, start + size / 2, start + size])
    for (const line of lines) {
      const delta = line - at;
      if (Math.abs(delta) < Math.abs(best?.delta ?? threshold)) best = { delta, line };
    }
  return best;
}

export function snapMove(box: Box, dx: number, dy: number, lines: SnapLines, threshold: number) {
  const x = nearest(box.x + dx, box.w, lines.x, threshold);
  const y = nearest(box.y + dy, box.h, lines.y, threshold);
  return { dx: dx + (x?.delta ?? 0), dy: dy + (y?.delta ?? 0), x: x?.line ?? null, y: y?.line ?? null };
}
