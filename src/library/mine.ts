import { create } from 'zustand';
import type { Node } from '../core/types';
import { az } from '../i18n/az';
import { idbGet, idbSet } from '../store/idb';
import { selectedNodes } from '../store/selection';
import { say } from '../store/state';

export interface SavedItem {
  id: string;
  name: string;
  nodes: Node[];
}

const KEY = 'library';

/** İstifadəçinin saxladığı fiqurlar («Mənim» bölməsi). */
export const useMine = create<{ items: SavedItem[] }>()(() => ({ items: [] }));

idbGet<SavedItem[]>(KEY).then((items) => items && useMine.setState({ items }), () => {});

function save(items: SavedItem[]) {
  useMine.setState({ items });
  return idbSet(KEY, items);
}

export async function saveSelection() {
  const nodes = selectedNodes();
  if (!nodes.length) return;
  const item = { id: crypto.randomUUID(), name: nodes[0].group ?? nodes[0].name, nodes };
  try {
    await save([...useMine.getState().items, item]);
    say(az.toast.saved);
  } catch {
    say(az.toast.storageFailed);
  }
}

export const removeSaved = (id: string) => save(useMine.getState().items.filter((i) => i.id !== id)).catch(() => say(az.toast.storageFailed));
