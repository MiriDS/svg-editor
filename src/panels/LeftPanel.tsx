import { az } from '../i18n/az';
import { set, useEditor } from '../store/state';
import { cx, Segmented } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { Layers } from './Layers';
import { Library } from './Library';
import { LottieLayers } from './LottieLayers';
import css from './Panels.module.css';

export function LeftPanel() {
  const tab = useEditor((s) => s.leftTab);
  const open = useEditor((s) => s.sheet === 'left');
  const lottie = useEditor((s) => s.lottie);
  return (
    <aside className={cx(css.panel, css.left, open && css.open)} aria-label={az.tools.panels}>
      <div className={css.tabs}>
        <Segmented
          label={az.tools.panels}
          value={tab}
          onChange={(leftTab) => set({ leftTab })}
          options={[
            { value: 'layers', label: <><Icon name="layers" />{az.layers.tab}</> },
            { value: 'library', label: <><Icon name="shapes" />{az.library.tab}</> },
          ]}
        />
      </div>
      {tab === 'library' ? <Library /> : lottie ? <LottieLayers layers={lottie.layers} /> : <Layers />}
    </aside>
  );
}
