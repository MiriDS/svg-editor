import { strToU8, zipSync } from 'fflate';
import { az } from '../../i18n/az';
import type { Lottie } from './types';

/** dotLottie v1 arxivi. */
export function writeDotLottie(data: Lottie, name: string): Uint8Array<ArrayBuffer> {
  const id = name.replace(/[^\p{L}\p{N}_-]+/gu, '-') || az.names.animation;
  const manifest = { version: '1.0', generator: az.app, author: '', animations: [{ id, speed: 1, loop: true, autoplay: true }] };
  return zipSync(
    { 'manifest.json': strToU8(JSON.stringify(manifest)), animations: { [`${id}.json`]: strToU8(JSON.stringify(data)) } },
    { level: 9 },
  );
}
