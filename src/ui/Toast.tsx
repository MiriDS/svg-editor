import { useEditor } from '../store/state';
import css from './Toast.module.css';

export function Toast() {
  const toast = useEditor((s) => s.toast);
  return (
    <div className={css.area} role="status">
      {toast && (
        <div key={toast} className={css.toast}>
          {toast}
        </div>
      )}
    </div>
  );
}
