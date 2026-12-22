import { az } from '../i18n/az';
import { renameDoc } from '../store/document';
import { openFile } from '../store/files';
import { redo, undo } from '../store/history';
import { say, set, useEditor } from '../store/state';
import { Button, cx, FileButton, IconButton, OPEN_TYPES } from '../ui/controls';
import { Icon } from '../ui/Icon';
import ui from '../ui/ui.module.css';
import css from './Header.module.css';

export const Logo = () => (
  <svg width="26" height="26" viewBox="0 0 30 30" aria-hidden="true">
    <rect width="30" height="30" rx="7" fill="var(--accent)" />
    <path d="M7 21C7 9 23 21 23 9" fill="none" stroke="#fff" strokeWidth="2.4" />
    <path d="M4.5 18.5h5v5h-5zM20.5 6.5h5v5h-5z" fill="#fff" />
  </svg>
);

const goStart = () => set({ view: 'start', playing: false, sheet: null });

async function open(file: File) {
  const error = await openFile(file);
  if (error) say(error);
}

export function Header() {
  const name = useEditor((s) => s.doc.name);
  const lottie = useEditor((s) => !!s.lottie);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const t = az.header;
  return (
    <header className={css.header}>
      <button type="button" className={css.home} aria-label={t.home} title={t.home} onClick={goStart}>
        <Logo />
        <span className={css.wide}>{az.app}</span>
      </button>
      <div className={cx(css.name, css.wide)}>
        <input
          className={ui.input}
          aria-label={t.fileName}
          style={{ width: `${Math.max(4, name.length + 3)}ch` }}
          value={name}
          onChange={(e) => renameDoc(e.target.value)}
        />
        <span>{lottie ? '.lottie' : '.svg'}</span>
      </div>
      <div className={css.history}>
        <IconButton icon="undo" label={t.undo} hint="Ctrl+Z" disabled={!canUndo} onClick={undo} />
        <IconButton icon="redo" label={t.redo} hint="Ctrl+Shift+Z" disabled={!canRedo} onClick={redo} />
      </div>
      <Button icon="file" className={css.wide} onClick={goStart}>
        {t.newDoc}
      </Button>
      <FileButton accept={OPEN_TYPES} onFile={open}>
        <Icon name="upload" />
        {t.open}
      </FileButton>
      <Button primary icon="download" title={`${t.export}  Ctrl+S`} onClick={() => set({ exporting: true, playing: false })}>
        {t.export}
      </Button>
    </header>
  );
}
