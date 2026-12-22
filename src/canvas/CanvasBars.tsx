import { useShallow } from 'zustand/react/shallow';
import { az } from '../i18n/az';
import { set, useEditor } from '../store/state';
import { fit, zoomBy } from '../store/view';
import { Button, cx, IconButton, NumberField } from '../ui/controls';
import ui from '../ui/ui.module.css';
import css from './Canvas.module.css';
import { finishPen } from './tools/pen';

const t = az.canvas;

/** Lövhənin üstündəki üç kiçik panel: yapışma və tor, alətin adı, böyütmə. */
export function CanvasBars() {
  const s = useEditor(
    useShallow(({ snap, grid, zoom, tool, playing, pen, sides, radius, lottie }) => ({ snap, grid, zoom, tool, playing, pen: !!pen, sides, radius, lottie: !!lottie })),
  );
  const [name, hint] = s.playing ? az.tools.playing : az.tools[s.tool];
  return (
    <>
      <div className={cx(ui.floating, css.bar)} style={{ left: 14 }}>
        <IconButton icon="magnet" label={t.snap} aria-pressed={s.snap} className={cx(ui.icon, s.snap && ui.on)} onClick={() => set({ snap: !s.snap })} />
        <IconButton icon="grid" label={t.grid} aria-pressed={s.grid} className={cx(ui.icon, s.grid && ui.on)} onClick={() => set({ grid: !s.grid })} />
      </div>
      <div className={cx(ui.floating, css.bar, css.hint)}>
        <strong>{name}</strong>
        <span>{s.lottie && s.tool === 'select' && !s.playing ? az.tools.lottieSelect : hint}</span>
        {(s.tool === 'polygon' || s.tool === 'star') && (
          <label>
            {az.tools.sides}
            <NumberField bare label={az.tools.sides} min={3} max={24} width={58} value={s.sides} onChange={(v) => set({ sides: Math.round(v) })} />
          </label>
        )}
        {s.tool === 'rect' && (
          <label>
            {az.tools.radius}
            <NumberField bare label={az.tools.radius} min={0} width={62} value={s.radius} onChange={(radius) => set({ radius })} />
          </label>
        )}
        {s.pen && (
          <Button primary onClick={() => finishPen(false)}>
            {az.tools.finish}
          </Button>
        )}
      </div>
      <div className={cx(ui.floating, css.bar)} style={{ right: 14 }}>
        <IconButton icon="minus" label={t.zoomOut} hint="-" onClick={() => zoomBy(0.8)} />
        <button type="button" className={cx(css.zoom, 'num')} title={t.zoom100} onClick={() => zoomBy(1 / s.zoom)}>
          {Math.round(s.zoom * 100)}%
        </button>
        <IconButton icon="plus" label={t.zoomIn} hint="+" onClick={() => zoomBy(1.25)} />
        <IconButton icon="fit" label={t.fit} hint="0" onClick={fit} />
      </div>
    </>
  );
}
