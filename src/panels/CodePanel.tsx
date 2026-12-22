import { useState } from 'react';
import { exportSvg } from '../core/svg/export';
import { az } from '../i18n/az';
import { openSvg } from '../store/files';
import { say, useEditor } from '../store/state';
import { copyText } from '../ui/clipboard';
import { Button } from '../ui/controls';
import ui from '../ui/ui.module.css';
import css from './Panels.module.css';

export function CodePanel() {
  const nodes = useEditor((s) => s.nodes);
  const doc = useEditor((s) => s.doc);
  const [draft, setDraft] = useState<string | null>(null);
  const code = draft ?? exportSvg(doc, nodes, { precision: 2, animation: true });
  const apply = () => {
    try {
      openSvg(code, doc.name);
      setDraft(null);
    } catch (e) {
      say((e as Error).message);
    }
  };
  return (
    <div className={css.code}>
      <textarea className={ui.scroll} aria-label={az.code.label} spellCheck={false} value={code} onChange={(e) => setDraft(e.target.value)} />
      <div className={ui.grid2}>
        <Button primary disabled={draft === null} onClick={apply}>
          {az.code.apply}
        </Button>
        <Button icon="copy" onClick={async () => say((await copyText(code)) ? az.toast.copied : az.toast.copyBlocked)}>
          {az.code.copy}
        </Button>
      </div>
    </div>
  );
}
