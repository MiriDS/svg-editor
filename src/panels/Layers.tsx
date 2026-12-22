import { memo, useMemo } from 'react';
import { nodeBox } from '../core/node';
import { r2, toPath } from '../core/path/serialize';
import type { Node } from '../core/types';
import { az } from '../i18n/az';
import { deleteSelected, duplicateSelected, groupSelected, moveNodesAbove, patchNodes, renameGroup, reorderSelected, ungroupSelected } from '../store/document';
import { select } from '../store/selection';
import { get, set, useEditor } from '../store/state';
import { cx, IconButton } from '../ui/controls';
import { Icon, iconPath } from '../ui/Icon';
import ui from '../ui/ui.module.css';
import { LayerRow, LockButton } from './LayerRow';
import css from './Panels.module.css';

let dragged: string[] = [];

const pick = (ids: string[], add: boolean) => select(add ? [...new Set([...get().selection, ...ids])] : ids);
const members = (group: string) => get().nodes.filter((n) => n.group === group).map((n) => n.id);

function Preview({ node: n }: { node: Node }) {
  if (n.kind === 'text')
    return (
      <svg className={css.preview} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path d={iconPath('text')} fill="none" stroke={n.fill === 'none' ? n.stroke : n.fill} strokeWidth="2" />
      </svg>
    );
  const b = nodeBox(n);
  const size = Math.max(b.w, b.h, 0.1) * 1.25;
  return (
    <svg
      className={css.preview}
      width="20"
      height="20"
      viewBox={`${r2(b.x + b.w / 2 - size / 2)} ${r2(b.y + b.h / 2 - size / 2)} ${r2(size)} ${r2(size)}`}
      aria-hidden="true"
    >
      <path d={toPath(n.segs, 2)} fill={n.gradient?.from ?? n.fill} fillRule={n.fillRule} stroke={n.stroke} strokeWidth={n.strokeWidth} />
    </svg>
  );
}

const NodeRow = memo(function NodeRow({ node: n, selected }: { node: Node; selected: boolean }) {
  return (
    <LayerRow
      name={n.kind === 'text' ? n.text : n.name}
      selected={selected}
      hidden={n.hidden}
      className={n.group ? css.member : undefined}
      preview={<Preview node={n} />}
      after={<LockButton locked={n.locked} name={n.name} onToggle={() => patchNodes([n.id], { locked: !n.locked })} />}
      onPick={(add) => pick([n.id], add)}
      onRename={(name) => patchNodes([n.id], n.kind === 'text' ? { text: name } : { name })}
      onToggleHidden={() => patchNodes([n.id], { hidden: !n.hidden })}
      onDragStart={() => (dragged = [n.id])}
      onDrop={() => moveNodesAbove(dragged, [n.id], n.group)}
    />
  );
});

const GroupRow = memo(function GroupRow({ name, selected, hidden, locked, collapsed }: {
  name: string;
  selected: boolean;
  hidden: boolean;
  locked: boolean;
  collapsed: boolean;
}) {
  return (
    <LayerRow
      name={name}
      selected={selected}
      hidden={hidden}
      className={css.group}
      before={
        <button
          type="button"
          className={css.toggle}
          aria-expanded={!collapsed}
          aria-label={`${az.layers.toggleGroup}: ${name}`}
          onClick={() => set((s) => ({ collapsed: { ...s.collapsed, [name]: !collapsed } }))}
        >
          <Icon name="chevron" size={15} />
        </button>
      }
      after={<LockButton locked={locked} name={name} onToggle={() => patchNodes(members(name), { locked: !locked })} />}
      onPick={(add) => pick(members(name), add)}
      onRename={(to) => renameGroup(name, to)}
      onToggleHidden={() => patchNodes(members(name), { hidden: !hidden })}
      onDragStart={() => (dragged = members(name))}
      onDrop={() => moveNodesAbove(dragged, members(name), null)}
    />
  );
});

export function Layers() {
  const nodes = useEditor((s) => s.nodes);
  const selection = useEditor((s) => s.selection);
  const collapsed = useEditor((s) => s.collapsed);
  const selected = useMemo(() => new Set(selection), [selection]);

  const groups = new Map<string, Node[]>();
  for (const n of nodes) if (n.group) groups.set(n.group, [...(groups.get(n.group) ?? []), n]);
  const seen = new Set<string>();
  const rows = nodes.toReversed().flatMap((n) => {
    const out = [];
    const g = n.group;
    if (g && !seen.has(g)) {
      seen.add(g);
      const all = groups.get(g)!;
      out.push(
        <GroupRow
          key={`group:${g}`}
          name={g}
          selected={all.every((x) => selected.has(x.id))}
          hidden={all.every((x) => x.hidden)}
          locked={all.every((x) => x.locked)}
          collapsed={!!collapsed[g]}
        />,
      );
    }
    if (!g || !collapsed[g]) out.push(<NodeRow key={n.id} node={n} selected={selected.has(n.id)} />);
    return out;
  });

  const none = !selection.length;
  const t = az.layers;
  return (
    <>
      <div className={cx(css.body, css.layers, ui.scroll)}>
        {rows.length ? <ul>{rows}</ul> : <p className={css.empty}>{t.empty}</p>}
      </div>
      <div className={css.actions}>
        <IconButton icon="front" label={t.front} hint="]" disabled={none} onClick={() => reorderSelected('front')} />
        <IconButton icon="back" label={t.back} hint="[" disabled={none} onClick={() => reorderSelected('back')} />
        <IconButton icon="group" label={t.group} hint="Ctrl+G" disabled={selection.length < 2} onClick={groupSelected} />
        <IconButton icon="ungroup" label={t.ungroup} hint="Ctrl+Shift+G" disabled={!nodes.some((n) => n.group && selected.has(n.id))} onClick={ungroupSelected} />
        <IconButton icon="copy" label={t.duplicate} hint="Ctrl+D" disabled={none} onClick={duplicateSelected} />
        <IconButton icon="trash" label={t.remove} hint="Delete" disabled={none} onClick={deleteSelected} />
      </div>
    </>
  );
}
