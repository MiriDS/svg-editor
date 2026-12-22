import type { TextNode } from '../types';

let ctx: CanvasRenderingContext2D | null = null;

/** Mətnin eni, lövhə vahidi ilə. */
export function measureText(n: Pick<TextNode, 'text' | 'fontFamily' | 'fontWeight' | 'fontSize'>): number {
  ctx ??= document.createElement('canvas').getContext('2d')!;
  ctx.font = `${n.fontWeight} 100px ${n.fontFamily}`;
  return (ctx.measureText(n.text || ' ').width * n.fontSize) / 100;
}
