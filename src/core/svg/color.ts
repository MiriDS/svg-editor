let ctx: CanvasRenderingContext2D | null = null;

const toHex = (rgb: number[]) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

/** İstənilən CSS rəngini [#rrggbb, şəffaflıq] cütünə çevirir. Naməlum rəng: qara. */
export function parseColor(value: string): [hex: string, alpha: number] {
  const v = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(v)) return [v.toLowerCase(), 1];
  if (/^#[0-9a-f]{3}$/i.test(v)) return ['#' + [...v.slice(1).toLowerCase()].map((c) => c + c).join(''), 1];
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(v);
  if (rgb) {
    const parts = rgb[1].split(/[\s,/]+/).filter(Boolean);
    const num = (s: string, full: number) => (s.endsWith('%') ? (parseFloat(s) / 100) * full : parseFloat(s));
    const channels = parts.slice(0, 3).map((p) => num(p, 255));
    if (channels.length === 3 && channels.every((c) => !isNaN(c)))
      return [toHex(channels), parts[3] === undefined ? 1 : Math.max(0, Math.min(1, num(parts[3], 1) || 0))];
  }
  // Qalanını (ad, hsl, oklch…) brauzer özü hesablasın.
  ctx ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#000000';
  ctx.fillStyle = v;
  const out = ctx.fillStyle as string;
  if (/^#[0-9a-f]{6}$/i.test(out)) return [out, 1];
  if (/^rgba?\(/.test(out)) return parseColor(out);
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return [toHex([r, g, b]), a / 255];
}

export const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);
