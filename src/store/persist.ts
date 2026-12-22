import { az } from '../i18n/az';
import { idbGet, idbSet } from './idb';
import { say, set, useEditor, type Snapshot } from './state';

const KEY = 'document';
const DELAY = 300;

/** Son sənədi bərpa edir, sonra hər dəyişikliyi avtomatik saxlayır. */
export async function startPersistence() {
  try {
    const saved = await idbGet<Snapshot>(KEY);
    if (saved?.doc) {
      const { nodes, doc, lottie } = saved;
      set({ nodes, doc, lottie, view: 'editor', format: lottie ? 'lottie' : 'svg' });
    }
  } catch {
    // Məxfi rejimdə IndexedDB bağlı ola bilər: redaktor saxlamasız işləyir.
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  let warned = false;
  const save = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    const { nodes, doc, lottie } = useEditor.getState();
    idbSet(KEY, { nodes, doc, lottie } satisfies Snapshot).catch(() => {
      if (!warned) say(az.toast.storageFailed);
      warned = true;
    });
  };
  useEditor.subscribe((s, p) => {
    if (s.nodes === p.nodes && s.doc === p.doc && s.lottie === p.lottie) return;
    clearTimeout(timer);
    timer = setTimeout(save, DELAY);
  });
  // Səhifə bağlananda gözləyən dəyişiklik itməsin.
  document.addEventListener('visibilitychange', () => document.hidden && save());
  window.addEventListener('pagehide', save);
}
