import { frameSvg } from '../canvas/player';
import { buildLottie } from '../core/lottie/build';
import type { Lottie } from '../core/lottie/types';
import { writeDotLottie } from '../core/lottie/write';
import { exportSvg, toDataUri } from '../core/svg/export';
import { loadGlyphs, outlineAll } from '../core/text/outline';
import type { Doc, Node, PathNode } from '../core/types';
import { az } from '../i18n/az';
import type { ExportFormat, Snapshot } from '../store/state';

export interface OutputOptions {
  format: ExportFormat;
  precision: number;
  minify: boolean;
  animation: boolean;
  scale: number;
}

/** Hazır fayl: mətn formatlarında `text`, ikilik formatda `bytes`. */
export interface Output {
  text: string | null;
  bytes: Uint8Array<ArrayBuffer> | null;
  /** Lottie formatlarının önizləməsi üçün. */
  lottie: Lottie | null;
}

const EXTENSIONS: Record<ExportFormat, string> = { svg: 'svg', png: 'png', jsx: 'jsx', native: 'jsx', uri: 'txt', json: 'json', lottie: 'lottie' };
export const extension = (f: ExportFormat) => `.${EXTENSIONS[f]}`;

const MIME: Record<ExportFormat, string> = {
  svg: 'image/svg+xml',
  png: 'image/png',
  jsx: 'text/plain',
  native: 'text/plain',
  uri: 'text/plain',
  json: 'application/json',
  lottie: 'application/zip',
};

const outlined = async (nodes: Node[]): Promise<PathNode[]> =>
  nodes.every((n) => n.kind === 'path') ? nodes : outlineAll(nodes, await loadGlyphs());

export async function produce({ nodes, doc, lottie }: Snapshot, o: OutputOptions): Promise<Output> {
  const text = (t: string): Output => ({ text: t, bytes: null, lottie: null });
  if (o.format === 'json' || o.format === 'lottie') {
    // Açılmış Lottie-nin rəqəmləri heç vaxt yuvarlaqlaşdırılmır.
    const data = lottie ?? buildLottie(doc, await outlined(nodes), o);
    return o.format === 'json'
      ? { text: JSON.stringify(data), bytes: null, lottie: data }
      : { text: null, bytes: writeDotLottie(data, doc.name), lottie: data };
  }
  if (lottie) return text(frameSvg());
  if (o.format === 'jsx' || o.format === 'native') return text(exportSvg(doc, nodes, { ...o, kind: o.format }));
  const svg = exportSvg(doc, nodes, o);
  return text(o.format === 'uri' ? toDataUri(svg) : svg);
}

/** Şəkil kimi göstərilən SVG. Səhifənin şriftləri şəklin içində işləmir, mətn kontura çevrilir. */
export async function pictureSvg({ nodes, doc, lottie }: Snapshot, o: Pick<OutputOptions, 'precision' | 'animation'>): Promise<string> {
  return lottie ? frameSvg() : exportSvg(doc, await outlined(nodes), { ...o, minify: true });
}

async function rasterize(svg: string, doc: Doc, scale: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: MIME.svg }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(doc.w * scale);
    canvas.height = Math.round(doc.h * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, MIME.png));
    if (!blob) throw new Error(az.toast.pngFailed);
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const fileName = (name: string) => name.replace(/[\\/:*?"<>|\p{Cc}]+/gu, '-').trim() || az.untitled;

export async function download(s: Snapshot, o: OutputOptions) {
  let blob: Blob;
  if (o.format === 'png') blob = await rasterize(await pictureSvg(s, { precision: 4, animation: false }), s.doc, o.scale);
  else {
    const out = await produce(s, o);
    blob = new Blob([out.bytes ?? out.text!], { type: MIME[o.format] });
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName(s.doc.name) + extension(o.format);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
