import { combine, simplifySegs, type BooleanOp } from '../core/boolean';
import { boxCenter, freeGroupName, gatherGroups, newId, nodesBox, transformNode } from '../core/node';
import { rotate, scale, translate } from '../core/path/matrix';
import { deletePoint, moveAnchor, setPointType } from '../core/path/nodes';
import { r2 } from '../core/path/serialize';
import { loadGlyphs, outlineText } from '../core/text/outline';
import type { Anim, AnimType, Doc, Matrix, Node, PathNode } from '../core/types';
import { az } from '../i18n/az';
import { commit } from './history';
import { addNodesToLottie } from './lottie';
import { selectedNodes } from './selection';
import { get, prefersReducedMotion, say, set, type State } from './state';
import { fitTo } from './view';

type Patch = Partial<Node> | ((n: Node) => Partial<Node>);

const apply = (n: Node, p: Patch) => ({ ...n, ...(typeof p === 'function' ? p(n) : p) }) as Node;

export function patchNodes(ids: string[], patch: Patch, key: string | null = null) {
  const set = new Set(ids);
  commit({ nodes: get().nodes.map((n) => (set.has(n.id) ? apply(n, patch) : n)) }, {}, key);
}

export const patchSelected = (patch: Patch, key: string | null = null) => {
  if (get().selection.length) patchNodes(get().selection, patch, key);
};

export const patchDoc = (patch: Partial<Doc>, key: string | null = null) => commit({ doc: { ...get().doc, ...patch } }, {}, key);

/** Faylın adı sənədin məzmunu deyil: tarixçəyə düşmür. */
export const renameDoc = (name: string) => set((s) => ({ doc: { ...s.doc, name } }));

export function transformSelected(m: Matrix, key: string | null = null) {
  const ids = new Set(get().selection);
  if (ids.size) commit({ nodes: get().nodes.map((n) => (ids.has(n.id) && !n.locked ? transformNode(n, m) : n)) }, {}, key);
}

export const nudge = (dx: number, dy: number) => {
  const s = get();
  const [n] = selectedNodes(s);
  if (s.tool === 'node' && s.point !== null && n?.kind === 'path') patchNodes([n.id], { segs: moveAnchor(n.segs, s.point, dx, dy) }, 'nudge');
  else transformSelected(translate(dx, dy), 'nudge');
};

export function flip(axis: 'x' | 'y') {
  const b = nodesBox(selectedNodes());
  if (!b) return;
  const [cx, cy] = boxCenter(b);
  transformSelected(axis === 'x' ? scale(-1, 1, cx, cy) : scale(1, -1, cx, cy));
}

export const rotateSelected = (degrees: number, key: string) => {
  const b = nodesBox(selectedNodes());
  if (b) transformSelected(rotate((degrees * Math.PI) / 180, ...boxCenter(b)), key);
};

/** Yeni fiqurları ən üstə əlavə edib seçir; Lottie rejimində yeni qat olur. */
export function addNodes(nodes: Node[], extra: Partial<State> = {}) {
  if (!nodes.length) return;
  if (get().lottie) addNodesToLottie(nodes);
  else commit({ nodes: [...get().nodes, ...nodes] }, { selection: nodes.map((n) => n.id), point: null, ...extra });
}

export function deleteSelected() {
  const ids = new Set(get().selection);
  if (ids.size) commit({ nodes: get().nodes.filter((n) => !ids.has(n.id)) }, { selection: [], point: null });
}

/** Surətlər: yeni id, yeni qrup adı. */
function cloneNodes(nodes: Node[], offset: number): Node[] {
  const names = new Map<string, string>();
  const taken: Pick<Node, 'group'>[] = [...get().nodes];
  return nodes.map((n) => {
    if (n.group && !names.has(n.group)) {
      const group = freeGroupName(n.group.replace(/ \d+$/, ''), taken);
      names.set(n.group, group);
      taken.push({ group });
    }
    return { ...transformNode(n, translate(offset, offset)), id: newId(), group: n.group && names.get(n.group)! };
  });
}

export const duplicateSelected = () => addNodes(cloneNodes(selectedNodes(), 12 / get().zoom));

let clipboard: Node[] = [];
export const copySelected = () => {
  const nodes = selectedNodes();
  if (nodes.length) clipboard = nodes;
};
export const pasteCopied = () => addNodes(cloneNodes(clipboard, 14 / get().zoom));

export function groupSelected() {
  const selected = selectedNodes();
  if (selected.length < 2) return;
  const { nodes } = get();
  const ids = new Set(selected.map((n) => n.id));
  const group = freeGroupName(az.names.group, nodes);
  commit({ nodes: gatherGroups(nodes.map((n) => (ids.has(n.id) ? { ...n, group } : n))) });
}

export function ungroupSelected() {
  if (selectedNodes().some((n) => n.group)) patchSelected({ group: null });
}

/** Önə və ya arxaya. Qrupun bir hissəsi seçilibsə, sıra qrupun içində dəyişir. */
export function reorderSelected(to: 'front' | 'back') {
  const selected = selectedNodes();
  if (!selected.length) return;
  const { nodes } = get();
  const ids = new Set(selected.map((n) => n.id));
  const arrange = (all: Node[]) => {
    const rest = all.filter((n) => !ids.has(n.id));
    return to === 'front' ? [...rest, ...selected] : [...selected, ...rest];
  };
  const { group } = selected[0];
  const members = group ? nodes.filter((n) => n.group === group) : [];
  if (group && selected.every((n) => n.group === group) && selected.length < members.length) {
    const start = nodes.indexOf(members[0]);
    commit({ nodes: [...nodes.slice(0, start), ...arrange(members), ...nodes.slice(start + members.length)] });
  } else {
    const whole = new Set(selected.flatMap((n) => (n.group && nodes.every((x) => x.group !== n.group || ids.has(x.id)) ? n.group : [])));
    // Bütöv seçilməyən qrupdan çıxan fiqurlar qrupsuz qalır.
    const loose = (n: Node) => (ids.has(n.id) && n.group && !whole.has(n.group) ? { ...n, group: null } : n);
    commit({ nodes: gatherGroups(arrange(nodes).map(loose)) });
  }
}

/** Qatlar panelində sürüşdürmə: `ids` fiqurlarını `target` sətrinin üstünə qoyur. */
export function moveNodesAbove(ids: string[], target: string[], intoGroup: string | null) {
  const moving = new Set(ids);
  if (target.some((id) => moving.has(id))) return;
  const { nodes } = get();
  const moved = nodes.filter((n) => moving.has(n.id));
  const rest = nodes.filter((n) => !moving.has(n.id));
  const wholeGroup = !!moved[0]?.group && moved.length > 1 && moved.every((n) => n.group === moved[0].group);
  let at = rest.findIndex((n) => n.id === target[target.length - 1]);
  if (at < 0) return;
  // Qrup başqa qrupun içinə düşə bilməz, onun üstünə qoyulur.
  if (wholeGroup) while (rest[at].group && rest[at + 1]?.group === rest[at].group) at++;
  const placed = wholeGroup ? moved : moved.map((n) => ({ ...n, group: intoGroup }));
  commit({ nodes: gatherGroups([...rest.slice(0, at + 1), ...placed, ...rest.slice(at + 1)]) });
}

export function renameGroup(from: string, to: string) {
  const { nodes, collapsed } = get();
  if (!to || nodes.some((n) => n.group === to)) return;
  commit({ nodes: nodes.map((n) => (n.group === from ? { ...n, group: to } : n)) }, { collapsed: { ...collapsed, [to]: collapsed[from] } });
}

export type Align = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom' | 'distributeX' | 'distributeY';

/** Qrup bir bütöv kimi düzlənir. Tək obyekt lövhəyə, bir neçəsi bir-birinə görə. */
export function alignSelected(mode: Align) {
  const selected = selectedNodes();
  const units: Node[][] = [];
  for (const n of selected) {
    const unit = n.group && units.find((u) => u[0].group === n.group);
    if (unit) unit.push(n);
    else units.push([n]);
  }
  if (!units.length) return;
  const { doc } = get();
  const moves = new Map<string, Matrix>();
  const all = nodesBox(selected)!;
  if (mode === 'distributeX' || mode === 'distributeY') {
    if (units.length < 3) return say(az.toast.threeShapes);
    const [pos, len] = mode === 'distributeX' ? (['x', 'w'] as const) : (['y', 'h'] as const);
    const items = units.map((unit) => ({ unit, box: nodesBox(unit)! })).sort((a, b) => a.box[pos] - b.box[pos]);
    const gap = (all[len] - items.reduce((sum, i) => sum + i.box[len], 0)) / (items.length - 1);
    let at = all[pos];
    for (const { unit, box } of items) {
      const d = at - box[pos];
      for (const n of unit) moves.set(n.id, pos === 'x' ? translate(d, 0) : translate(0, d));
      at += box[len] + gap;
    }
  } else {
    const r = units.length > 1 ? all : { x: 0, y: 0, w: doc.w, h: doc.h };
    for (const unit of units) {
      const b = nodesBox(unit)!;
      const m = {
        left: () => translate(r.x - b.x, 0),
        centerX: () => translate(r.x + r.w / 2 - b.x - b.w / 2, 0),
        right: () => translate(r.x + r.w - b.x - b.w, 0),
        top: () => translate(0, r.y - b.y),
        centerY: () => translate(0, r.y + r.h / 2 - b.y - b.h / 2),
        bottom: () => translate(0, r.y + r.h - b.y - b.h),
      }[mode]();
      for (const n of unit) moves.set(n.id, m);
    }
  }
  commit({ nodes: get().nodes.map((n) => (moves.has(n.id) && !n.locked ? transformNode(n, moves.get(n.id)!) : n)) });
}

export async function combineSelected(op: BooleanOp) {
  const paths = selectedNodes().filter((n): n is PathNode => n.kind === 'path' && !n.locked);
  if (paths.length < 2) return say(az.toast.twoShapes);
  const { nodes } = get();
  try {
    const segs = await combine(paths, op);
    if (get().nodes !== nodes) return; // Hesablama vaxtı sənəd dəyişib.
    if (segs.length < 2) return say(az.toast.emptyResult);
    const [first] = paths;
    const ids = new Set(paths.map((n) => n.id));
    const result: PathNode = {
      ...first,
      id: newId(),
      name: az.names.united,
      segs,
      fillRule: 'nonzero',
      fill: first.fill === 'none' ? get().color : first.fill,
    };
    commit({ nodes: nodes.flatMap((n) => (n.id === first.id ? [result] : ids.has(n.id) ? [] : [n])) }, { selection: [result.id] });
  } catch {
    say(az.toast.combineFailed);
  }
}

const editedPath = () => {
  const [n] = selectedNodes();
  return n?.kind === 'path' ? n : null;
};

export async function simplifySelected() {
  const n = editedPath();
  if (!n) return;
  try {
    const segs = await simplifySegs(n.segs);
    if (!segs) return say(az.toast.alreadySimple);
    if (!get().nodes.includes(n)) return;
    patchNodes([n.id], { segs });
    set({ point: null });
    say(az.toast.simplified(n.segs.length, segs.length));
  } catch {
    say(az.toast.moduleFailed);
  }
}

export function deleteSelectedPoint() {
  const n = editedPath();
  const { point, nodes } = get();
  if (!n || point === null) return;
  const segs = deletePoint(n.segs, point);
  if (segs.length < 2) return deleteSelected();
  commit({ nodes: nodes.map((x) => (x.id === n.id ? { ...n, segs } : x)) }, { point: null });
}

export function setSelectedPointType(type: 'smooth' | 'corner') {
  const n = editedPath();
  const { point } = get();
  if (n && point !== null) patchNodes([n.id], { segs: setPointType(n.segs, point, type) });
}

export async function outlineSelected() {
  const n = selectedNodes()[0];
  if (n?.kind !== 'text') return;
  try {
    const path = outlineText(n, await loadGlyphs());
    if (path && get().nodes.includes(n)) commit({ nodes: get().nodes.map((x) => (x.id === n.id ? path : x)) });
  } catch {
    say(az.toast.glyphsFailed);
  }
}

export function cropToContent() {
  const { nodes, doc } = get();
  const b = nodesBox(nodes.filter((n) => !n.hidden));
  if (!b?.w || !b.h) return;
  const next = { ...doc, w: r2(b.w), h: r2(b.h) };
  commit({ doc: next, nodes: nodes.map((n) => transformNode(n, translate(-b.x, -b.y))) }, fitTo(next));
}

export const paletteOf = (nodes: Node[]): string[] =>
  [...new Set(nodes.flatMap((n) => (n.gradient ? [n.gradient.from, n.gradient.to, n.stroke] : [n.fill, n.stroke])))].filter((c) => c !== 'none').slice(0, 24);

/** Bir rəngi bütün sənəddə dəyişir. */
export function replaceDocColor(from: string, to: string, key: string) {
  const swap = (c: string) => (c === from ? to : c);
  commit(
    {
      nodes: get().nodes.map((n) => ({
        ...n,
        fill: swap(n.fill),
        stroke: swap(n.stroke),
        gradient: n.gradient && { ...n.gradient, from: swap(n.gradient.from), to: swap(n.gradient.to) },
      })),
    },
    {},
    key,
  );
}

const LOOPING: AnimType[] = ['pulse', 'spin', 'swing', 'bounce'];
const DEFAULT_ANIM: Anim = { type: 'fade', duration: 1, delay: 0, loop: false };

let replayTimer: ReturnType<typeof setTimeout>;
/** CSS animasiyalarını əvvəldən başladır. */
export function replay() {
  set({ playing: false });
  clearTimeout(replayTimer);
  replayTimer = setTimeout(() => set({ playing: true }), 40);
}

export function setAnimType(type: AnimType | null) {
  if (!type) return patchSelected({ anim: null });
  const slow = type === 'swing' || type === 'spin';
  patchSelected((n) => ({ anim: { ...DEFAULT_ANIM, ...n.anim, type, duration: slow ? 2 : 1, loop: LOOPING.includes(type) } }));
  if (!prefersReducedMotion()) replay();
}

export const patchAnim = (patch: Partial<Anim>, key: string | null = null) =>
  patchSelected((n) => (n.anim ? { anim: { ...n.anim, ...patch } } : {}), key);

export function staggerSelected() {
  let i = 0;
  patchSelected((n) => (n.anim ? { anim: { ...n.anim, delay: r2(i++ * 0.12) } } : {}));
  if (!prefersReducedMotion()) replay();
}

export const setDelay = (id: string, delay: number, key: string) =>
  patchNodes([id], (n) => (n.anim ? { anim: { ...n.anim, delay: Math.max(0, Math.min(3.8, Math.round(delay * 20) / 20)) } } : {}), key);

