import { unzipSync } from 'fflate';
import { az } from '../../i18n/az';
import type { Lottie } from './types';

const MAX_ENTRY = 100_000_000;
const MIME: Record<string, string> = { jpg: 'jpeg', svg: 'svg+xml' };

const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

const isZip = (b: Uint8Array) => b[0] === 0x50 && b[1] === 0x4b;

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function parseJson(text: string): Lottie {
  let d: Lottie;
  try {
    d = JSON.parse(text);
  } catch {
    throw new Error(az.errors.badJson);
  }
  const valid =
    d && Array.isArray(d.layers) && d.layers.length > 0 && d.layers.every((l) => l && typeof l === 'object' && typeof l.ty === 'number') &&
    d.w > 0 && d.h > 0 && d.op > (d.ip || 0);
  if (!valid) throw new Error(az.errors.notLottie);
  d.fr ||= 30;
  d.ip ||= 0;
  for (const l of d.layers) l.ks ??= {};
  return d;
}

function readArchive(bytes: Uint8Array): Lottie {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => f.originalSize < MAX_ENTRY });
  } catch {
    throw new Error(az.errors.badArchive);
  }
  // v1: animations/, v2: a/
  const main = Object.keys(files).find((name) => /^(animations|a)\/.+\.json$/.test(name));
  if (!main) throw new Error(az.errors.emptyArchive);
  const d = parseJson(decode(files[main]));
  for (const a of d.assets ?? []) {
    if (!a.p || a.p.startsWith('data:')) continue;
    const name = Object.keys(files).find((f) => f.endsWith('/' + a.p));
    if (!name) continue;
    const ext = name.split('.').pop()!.toLowerCase();
    a.p = `data:image/${MIME[ext] ?? ext};base64,${toBase64(files[name])}`;
    a.u = '';
    a.e = 1;
  }
  return d;
}

/** `.json` və ya `.lottie` baytlarını oxuyur; format məzmundan tanınır. */
export const readLottie = (bytes: Uint8Array): Lottie => (isZip(bytes) ? readArchive(bytes) : parseJson(decode(bytes)));

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/**
 * Pleyerə verilən surət. Orijinal dəyişmir, amma pleyer kənar şəkil, səs və şrift
 * ünvanlarına müraciət etməsin deyə onlar surətdən çıxarılır.
 */
export function playable(source: Lottie): Lottie {
  const d = structuredClone(source);
  for (const a of d.assets ?? []) {
    if (typeof a.p !== 'string' || a.p.startsWith('data:')) continue;
    a.p = BLANK;
    a.u = '';
    a.e = 1;
  }
  const fonts = d.fonts as { list?: Record<string, unknown>[] } | undefined;
  for (const f of fonts?.list ?? []) for (const key of ['fPath', 'fOrigin', 'origin']) delete f[key];
  return d;
}
