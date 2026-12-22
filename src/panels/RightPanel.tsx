import { az } from '../i18n/az';
import { set, useEditor, type State } from '../store/state';
import { cx, Segmented } from '../ui/controls';
import ui from '../ui/ui.module.css';
import { AnimationPanel } from './AnimationPanel';
import { CodePanel } from './CodePanel';
import { DesignPanel } from './DesignPanel';
import { LottiePanel } from './LottiePanel';
import css from './Panels.module.css';

const pick = (rightTab: State['rightTab']) => set({ rightTab, playing: false, ...(rightTab === 'animation' && { tool: 'select' as const, pen: null, draft: null }) });

export function RightPanel() {
  const tab = useEditor((s) => s.rightTab);
  const open = useEditor((s) => s.sheet === 'right');
  const lottie = useEditor((s) => s.lottie);
  const t = az.props;
  return (
    <aside className={cx(css.panel, css.right, open && css.open)} aria-label={t.label}>
      {!lottie && (
        <div className={css.tabs}>
          <Segmented
            label={t.label}
            value={tab}
            onChange={pick}
            options={[
              { value: 'design', label: t.design },
              { value: 'animation', label: t.animation },
              { value: 'code', label: t.code },
            ]}
          />
        </div>
      )}
      {!lottie && tab === 'code' ? (
        <CodePanel />
      ) : (
        <div className={cx(css.body, ui.scroll)}>
          {lottie ? <LottiePanel lottie={lottie} /> : tab === 'animation' ? <AnimationPanel /> : <DesignPanel />}
        </div>
      )}
    </aside>
  );
}
