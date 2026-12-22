import { memo } from 'react';
import { layerIssues } from '../core/lottie/issues';
import type { Layer } from '../core/lottie/types';
import { az } from '../i18n/az';
import { editLottie, layerCommand, moveLayerTo } from '../store/lottie';
import { selectLayer } from '../store/selection';
import { useEditor } from '../store/state';
import { cx, IconButton } from '../ui/controls';
import { Icon, iconPath, type IconName } from '../ui/Icon';
import ui from '../ui/ui.module.css';
import { LayerRow } from './LayerRow';
import css from './Panels.module.css';

let dragged = -1;

const ICONS: Record<number, IconName> = { 0: 'layers', 1: 'rect', 2: 'image', 3: 'select', 4: 'shapes', 5: 'text' };

export const layerType = (l: Layer) => az.lottie.types[l.ty] ?? az.names.layer;
export const layerName = (l: Layer) => l.nm || layerType(l);
export const issueText = (l: Layer) =>
  layerIssues(l)
    .map((i) => az.lottie.issues[i])
    .join(', ');

const Row = memo(function Row({ layer: l, index, selected }: { layer: Layer; index: number; selected: boolean }) {
  const issues = issueText(l);
  return (
    <LayerRow
      name={layerName(l)}
      selected={selected}
      hidden={!!l.hd}
      preview={
        <svg className={css.preview} width="20" height="20" viewBox="-3 -3 30 30" aria-hidden="true">
          <path d={iconPath(ICONS[l.ty] ?? 'warning')} fill="none" stroke="#2a2a2c" strokeWidth="2.2" />
        </svg>
      }
      after={
        issues && (
          <span className={css.warning} role="img" aria-label={az.layers.keeps(issues)} title={az.layers.keeps(issues)}>
            <Icon name="warning" size={15} />
          </span>
        )
      }
      onPick={() => selectLayer(index)}
      onRename={(name) => editLottie((d) => void (d.layers[index].nm = name))}
      onToggleHidden={() => editLottie((d) => void (d.layers[index].hd = !l.hd))}
      onDragStart={() => (dragged = index)}
      onDrop={() => dragged >= 0 && moveLayerTo(dragged, index)}
    />
  );
});

export function LottieLayers({ layers }: { layers: Layer[] }) {
  const selected = useEditor((s) => s.layer);
  const none = selected === null;
  const t = az.layers;
  return (
    <>
      <div className={cx(css.body, css.layers, ui.scroll)}>
        <ul>
          {layers.map((l, i) => (
            <Row key={i} layer={l} index={i} selected={selected === i} />
          ))}
        </ul>
      </div>
      <div className={css.actions}>
        <IconButton icon="front" label={t.up} hint="]" disabled={none} onClick={() => layerCommand('up')} />
        <IconButton icon="back" label={t.down} hint="[" disabled={none} onClick={() => layerCommand('down')} />
        <IconButton icon="copy" label={t.duplicate} hint="Ctrl+D" disabled={none} onClick={() => layerCommand('duplicate')} />
        <IconButton icon="trash" label={t.remove} hint="Delete" disabled={none} onClick={() => layerCommand('remove')} />
      </div>
    </>
  );
}
