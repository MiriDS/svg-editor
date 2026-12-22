import { useMemo } from 'react';
import { byteLength, exportSvg, formatBytes } from '../core/svg/export';
import { az } from '../i18n/az';
import { cropToContent, paletteOf, patchDoc, replaceDocColor } from '../store/document';
import { useEditor } from '../store/state';
import { Button, ColorInput, NumberField, Palette } from '../ui/controls';
import ui from '../ui/ui.module.css';
import css from './Panels.module.css';

const t = az.props;

/** Heç nə seçilməyəndə: lövhənin və sənədin xassələri. */
export function DocumentPanel() {
  const nodes = useEditor((s) => s.nodes);
  const doc = useEditor((s) => s.doc);
  const palette = useMemo(() => paletteOf(nodes), [nodes]);
  const { before, after } = useMemo(
    () => ({
      before: doc.originalSize || byteLength(exportSvg(doc, nodes, { precision: 6, animation: true })),
      after: byteLength(exportSvg(doc, nodes, { precision: 2, minify: true, animation: true })),
    }),
    [doc, nodes],
  );
  const percent = Math.round((1 - after / before) * 100);
  return (
    <>
      <div className={ui.section}>
        <h2 className={ui.title}>{t.artboard}</h2>
        <div className={ui.grid2}>
          <NumberField mark="E" label={t.artboardWidth} min={1} max={20000} value={doc.w} onChange={(w) => patchDoc({ w }, 'width')} />
          <NumberField mark="H" label={t.artboardHeight} min={1} max={20000} value={doc.h} onChange={(h) => patchDoc({ h }, 'height')} />
        </div>
        <Button onClick={cropToContent}>{t.crop}</Button>
        <div className={ui.between}>
          <span>{t.background}</span>
          <div className={ui.row}>
            <button type="button" className={ui.chip} aria-pressed={!doc.bg} onClick={() => doc.bg && patchDoc({ bg: null })}>
              {t.transparent}
            </button>
            <ColorInput label={t.background} value={doc.bg ?? '#ffffff'} onChange={(bg) => patchDoc({ bg }, 'bg')} />
          </div>
        </div>
      </div>
      <div className={ui.section}>
        <h2>{t.palette}</h2>
        <p className={ui.note}>{t.paletteHint}</p>
        <Palette colors={palette} onReplace={replaceDocColor} />
      </div>
      <div className={ui.section}>
        <h2>{t.accessibility}</h2>
        <input className={ui.input} aria-label={t.title} placeholder={t.titleHint} value={doc.title} onChange={(e) => patchDoc({ title: e.target.value }, 'title')} />
        <input className={ui.input} aria-label={t.desc} placeholder={t.descHint} value={doc.desc} onChange={(e) => patchDoc({ desc: e.target.value }, 'desc')} />
      </div>
      <div className={ui.section}>
        <h2>{t.fileSize}</h2>
        <div className={css.size}>
          <div style={{ width: `${Math.max(4, Math.min(100, (after / before) * 100))}%` }} />
        </div>
        <p className="num">{percent > 0 ? `${formatBytes(before)} → ${formatBytes(after)}  (−${percent}%)` : formatBytes(after)}</p>
      </div>
    </>
  );
}
