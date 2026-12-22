import { memo, useState, type ReactNode } from 'react';
import { az } from '../i18n/az';
import { cx } from '../ui/controls';
import { Icon } from '../ui/Icon';
import ui from '../ui/ui.module.css';
import css from './Panels.module.css';

interface LayerRowProps {
  name: string;
  selected: boolean;
  hidden: boolean;
  className?: string;
  before?: ReactNode;
  preview?: ReactNode;
  after?: ReactNode;
  onPick: (add: boolean) => void;
  onRename: (name: string) => void;
  onToggleHidden: () => void;
  onDragStart: () => void;
  onDrop: () => void;
}

/** Həm fiqur, həm qrup, həm də Lottie qatı üçün ümumi sətir. */
export function LayerRow(p: LayerRowProps) {
  const [editing, setEditing] = useState(false);
  const [over, setOver] = useState(false);
  const rename = (value: string) => {
    setEditing(false);
    const name = value.trim();
    if (name && name !== p.name) p.onRename(name);
  };
  return (
    <li
      className={cx(css.row, p.className, p.selected && css.selected, p.hidden && css.faded, over && css.over)}
      draggable={!editing}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', p.name);
        e.dataTransfer.effectAllowed = 'move';
        p.onDragStart();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        p.onDrop();
      }}
    >
      {p.before}
      {editing ? (
        <input
          className={cx(ui.input, css.rename)}
          aria-label={az.layers.rename}
          autoFocus
          defaultValue={p.name}
          onFocus={(e) => e.target.select()}
          onBlur={(e) => rename(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') rename(e.currentTarget.value);
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <button
          type="button"
          className={css.main}
          aria-pressed={p.selected}
          title={az.layers.renameHint}
          onClick={(e) => p.onPick(e.shiftKey)}
          onDoubleClick={() => setEditing(true)}
          onKeyDown={(e) => e.key === 'F2' && setEditing(true)}
        >
          {p.preview}
          <span>{p.name}</span>
        </button>
      )}
      {p.after}
      <button
        type="button"
        className={css.quiet}
        aria-pressed={p.hidden}
        aria-label={`${p.hidden ? az.layers.show : az.layers.hide}: ${p.name}`}
        title={p.hidden ? az.layers.show : az.layers.hide}
        onClick={p.onToggleHidden}
      >
        <Icon name={p.hidden ? 'eyeOff' : 'eye'} size={15} />
      </button>
    </li>
  );
}

export const LockButton = memo(function LockButton({ locked, name, onToggle }: { locked: boolean; name: string; onToggle: () => void }) {
  const label = locked ? az.layers.unlock : az.layers.lock;
  return (
    <button type="button" className={css.quiet} aria-pressed={locked} aria-label={`${label}: ${name}`} title={label} onClick={onToggle}>
      <Icon name={locked ? 'lock' : 'unlock'} size={15} />
    </button>
  );
});
