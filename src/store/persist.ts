import { az } from '../i18n/az';
import { idbGet, idbSet } from './idb';
import { say, set, useEditor, type Snapshot } from './state';

const KEY = 'document';

/** Son sənədi bərpa edir, sonra hər bitmiş dəyişikliyi avtomatik saxlayır. */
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

  let pending = false;
  let writing = false;
  let warned = false;
  const save = async () => {
    pending = true;
    if (writing) return;
    writing = true;
    while (pending) {
      pending = false;
      const { nodes, doc, lottie } = useEditor.getState();
      try {
        await idbSet(KEY, { nodes, doc, lottie } satisfies Snapshot);
      } catch {
        if (!warned) say(az.toast.storageFailed);
        warned = true;
      }
    }
    writing = false;
  };
  // Hər bitmiş dəyişiklik `future`-u yeniləyir; sürüşdürmənin ara kadrları isə yox, onlar yazılmır.
  useEditor.subscribe((s, p) => {
    if (s.future !== p.future || s.doc !== p.doc) void save();
  });
}
