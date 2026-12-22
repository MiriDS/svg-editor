import type { AnimationItem } from 'lottie-web';
import { playable } from '../core/lottie/read';
import type { Lottie } from '../core/lottie/types';
import { az } from '../i18n/az';
import { get, prefersReducedMotion, say, set } from '../store/state';

/**
 * Lövhədəki Lottie pleyeri. Yeni JSON gizli elementdə hazırlanır və yalnız hazır olanda
 * köhnəsini əvəz edir: redaktə vaxtı ekran yanıb-sönmür.
 */

interface PlayerElement {
  getBaseElement?(): SVGElement | null;
}
type Item = AnimationItem & { renderer: { elements: (PlayerElement | null | undefined)[] } };

const TIMEOUT = 6000;

let host: SVGGElement | null = null;
let current: Item | null = null;
let shown: Lottie | null = null;
let loading = false;
let running = false;

export const loadPlayer = async () => (await import('lottie-web/build/player/lottie_light')).default;

const listeners = new Set<() => void>();
/** Kadr dəyişəndə çağırılır (zaman xəttinin göstəricisi üçün). */
export const onFrame = (fn: () => void) => {
  listeners.add(fn);
  fn();
  return () => void listeners.delete(fn);
};
const notify = () => listeners.forEach((fn) => fn());

export const progress = () => (current ? current.currentFrame / Math.max(1, current.totalFrames) : 0);
export const currentFrame = () => (current ? Math.floor(current.currentFrame + current.firstFrame) : (get().lottie?.ip ?? 0));

function clear() {
  current?.destroy();
  current = null;
  running = false;
  host?.replaceChildren();
}

export function attachPlayer(g: SVGGElement) {
  host = g;
  sync();
  return () => {
    clear();
    host = null;
    shown = null;
  };
}

async function load(data: Lottie) {
  loading = true;
  const target = host!;
  const holder = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  holder.style.visibility = 'hidden';
  target.append(holder);
  let item: Item | null = null;
  let stop = () => {};
  try {
    const lottie = await loadPlayer();
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT);
      // Pleyer bəzi xətaları öz taymerində atır, onları yalnız window tuta bilir.
      const onError = (e: ErrorEvent) => {
        e.preventDefault();
        reject(e.error);
      };
      window.addEventListener('error', onError);
      stop = () => {
        clearTimeout(timer);
        window.removeEventListener('error', onError);
      };
      item = lottie.loadAnimation({
        container: holder,
        renderer: 'svg',
        loop: true,
        autoplay: false,
        animationData: playable(data),
        rendererSettings: { progressiveLoad: false },
      }) as Item;
      item.addEventListener('data_failed', () => reject(new Error('data')));
      item.addEventListener('error', () => reject(new Error('render')));
      item.addEventListener('DOMLoaded', () => resolve());
    });
    const ready = item as unknown as Item;
    if (host !== target) return ready.destroy();
    const svg = holder.querySelector('svg');
    svg?.removeAttribute('style');
    svg?.setAttribute('width', String(data.w));
    svg?.setAttribute('height', String(data.h));
    // İlk kadr boş ola bilər: hərəkət söndürülübsə, dolu kadr göstərilir.
    const frame = current?.currentFrame ?? (prefersReducedMotion() ? ready.totalFrames * 0.6 : 0);
    current?.destroy();
    for (const c of [...target.childNodes]) if (c !== holder) c.remove();
    current = ready;
    running = false;
    ready.goToAndStop(Math.min(frame, ready.totalFrames - 0.01), true);
    holder.style.visibility = '';
    ready.addEventListener('enterFrame', notify);
  } catch {
    try {
      (item as Item | null)?.destroy();
    } catch {
      // Yarımçıq yüklənmiş pleyer özünü silə bilmir.
    }
    clear();
    if (get().lottie) {
      set({ layerBox: null, playing: false });
      say(az.toast.playerFailed);
    }
  } finally {
    stop();
    shown = data;
    loading = false;
    notify();
    if (host) sync();
  }
}

/** Pleyeri store ilə uzlaşdırır: yeni JSON, oynatma və seçilmiş qatın çərçivəsi. */
export function sync() {
  const { lottie, playing } = get();
  if (!host || loading) return;
  if (!lottie) {
    clear();
    shown = null;
    return;
  }
  if (shown !== lottie) return void load(lottie);
  if (current && playing !== running) {
    running = playing;
    if (playing) current.play();
    else current.pause();
  }
  if (!playing) measureLayer();
}

/** t: 0–1 */
export function seek(t: number) {
  if (get().playing) set({ playing: false });
  if (!current) return;
  running = false;
  current.goToAndStop(Math.min(current.totalFrames - 0.01, t * current.totalFrames), true);
  notify();
  measureLayer();
}

const layerElement = (i: number) => current?.renderer.elements[i]?.getBaseElement?.() ?? null;

export function hitLayer(p: { clientX: number; clientY: number }): number | null {
  const layers = get().lottie?.layers ?? [];
  for (const e of document.elementsFromPoint(p.clientX, p.clientY)) {
    if (!host?.contains(e)) continue;
    const i = layers.findIndex((_, k) => layerElement(k)?.contains(e));
    if (i >= 0) return i;
  }
  return null;
}

function measureLayer() {
  const s = get();
  const el = s.layer === null ? null : layerElement(s.layer);
  const r = el?.getBoundingClientRect();
  const origin = host?.ownerSVGElement?.getBoundingClientRect();
  if (!r || !origin || (!r.width && !r.height)) {
    if (s.layerBox) set({ layerBox: null });
    return;
  }
  const box = {
    x: (r.left - origin.left) / s.zoom + s.panX,
    y: (r.top - origin.top) / s.zoom + s.panY,
    w: r.width / s.zoom,
    h: r.height / s.zoom,
  };
  const old = s.layerBox;
  if (!old || (['x', 'y', 'w', 'h'] as const).some((k) => Math.abs(box[k] - old[k]) > 0.05)) set({ layerBox: box });
}

/** Görünən kadr müstəqil SVG kimi; qatların adları `id` olur. */
export function frameSvg(): string {
  const svg = host?.querySelector('svg');
  const { lottie, doc } = get();
  if (!svg || !lottie) return '';
  const named = lottie.layers.map((l, i) => [layerElement(i), l.nm || `${az.names.layer} ${i + 1}`] as const);
  for (const [el, name] of named) el?.setAttribute('data-name', name);
  const copy = svg.cloneNode(true) as SVGSVGElement;
  for (const [el] of named) el?.removeAttribute('data-name');

  for (const e of copy.querySelectorAll('[data-name]')) {
    const name = e.getAttribute('data-name')!;
    e.removeAttribute('data-name');
    const shapes = e.querySelectorAll('path,rect,image');
    (shapes.length === 1 ? shapes[0] : e).id = name;
  }
  // Pleyerin ümumi örtük qrupu atılır ki, hər qat ayrıca qrup olsun.
  const wrapper = [...copy.children].find((c) => c.localName === 'g');
  wrapper?.replaceWith(...wrapper.childNodes);
  for (const e of copy.querySelectorAll<SVGElement>('[style]')) if (e.style.display === 'none') e.remove();
  for (const { name } of [...copy.attributes]) if (!name.startsWith('xmlns')) copy.removeAttribute(name);
  copy.setAttribute('viewBox', `0 0 ${doc.w} ${doc.h}`);
  copy.setAttribute('width', String(doc.w));
  copy.setAttribute('height', String(doc.h));
  for (const clip of copy.querySelectorAll('clipPath')) if (!copy.querySelector(`[clip-path*="${CSS.escape(clip.id)}"]`)) clip.remove();
  return new XMLSerializer().serializeToString(copy);
}
