import { hasTimeline, useEditor } from '../store/state';
import css from './Toast.module.css';

export function Toast() {
  const toast = useEditor((s) => s.toast);
  const raised = useEditor((s) => hasTimeline(s) && s.view === 'editor' && !s.exporting);
  return (
    <div className={css.area} style={raised ? { bottom: 296 } : undefined} role="status">
      {toast && (
        <div key={toast} className={css.toast}>
          {toast}
        </div>
      )}
    </div>
  );
}
