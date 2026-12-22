import type { Box } from '../types';

export function rectPath(x: number, y: number, w: number, h: number, rx = 0, ry = rx): string {
  rx = Math.max(0, Math.min(rx, w / 2));
  ry = Math.max(0, Math.min(ry, h / 2));
  if (!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
  const a = `A${rx} ${ry} 0 0 1 `;
  return `M${x + rx} ${y}H${x + w - rx}${a}${x + w} ${y + ry}V${y + h - ry}${a}${x + w - rx} ${y + h}H${x + rx}${a}${x} ${y + h - ry}V${y + ry}${a}${x + rx} ${y}Z`;
}

export function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  const a = `A${rx} ${ry} 0 0 1 `;
  return `M${cx} ${cy - ry}${a}${cx + rx} ${cy}${a}${cx} ${cy + ry}${a}${cx - rx} ${cy}${a}${cx} ${cy - ry}Z`;
}

/** Çərçivəyə yerləşən düzgün çoxbucaqlı və ya ulduz. */
export function polygonPath(b: Box, sides: number, star: boolean): string {
  const n = star ? sides * 2 : sides;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const r = star && i % 2 ? 0.45 : 1;
    d += `${i ? 'L' : 'M'}${b.x + b.w / 2 + (Math.cos(a) * r * b.w) / 2} ${b.y + b.h / 2 + (Math.sin(a) * r * b.h) / 2}`;
  }
  return d + 'Z';
}
