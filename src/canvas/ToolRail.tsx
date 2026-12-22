import { Fragment } from 'react';
import { az } from '../i18n/az';
import { setTool } from '../store/selection';
import { get, set, useEditor } from '../store/state';
import { cx, IconButton } from '../ui/controls';
import ui from '../ui/ui.module.css';
import css from './Canvas.module.css';
import { TOOLS } from './tools';

const toggleSheet = (sheet: 'left' | 'right') => set({ sheet: get().sheet === sheet ? null : sheet });

export function ToolRail() {
  const tool = useEditor((s) => s.tool);
  const lottie = useEditor((s) => !!s.lottie);
  const timeline = useEditor((s) => !!s.lottie || s.rightTab === 'animation');
  const sheet = useEditor((s) => s.sheet);
  return (
    <nav className={cx(ui.floating, css.rail, timeline && css.raised)} aria-label={az.tools.label}>
      <IconButton className={cx(css.tool, css.mobile)} icon="layers" size={18} label={az.tools.panels} aria-pressed={sheet === 'left'} onClick={() => toggleSheet('left')} />
      <IconButton className={cx(css.tool, css.mobile)} icon="sliders" size={18} label={az.tools.props} aria-pressed={sheet === 'right'} onClick={() => toggleSheet('right')} />
      {TOOLS.filter((t) => !lottie || !t.svgOnly).map((t) => (
        <Fragment key={t.id}>
          {t.separated && <hr />}
          <IconButton className={css.tool} icon={t.icon} size={18} label={az.tools[t.id][0]} hint={t.key} aria-pressed={tool === t.id} onClick={() => setTool(t.id)} />
        </Fragment>
      ))}
    </nav>
  );
}
