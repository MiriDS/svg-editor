import { useMemo } from 'react';
import { ANIM_TYPES } from '../core/svg/anim';
import type { AnimType } from '../core/types';
import { az } from '../i18n/az';
import { patchAnim, setAnimType, staggerSelected } from '../store/document';
import { selectedNodes } from '../store/selection';
import { useEditor } from '../store/state';
import { Button, Check, cx, Range } from '../ui/controls';
import ui from '../ui/ui.module.css';
import css from './Panels.module.css';

const t = az.anim;

const Preset = ({ type, active, disabled }: { type: AnimType | null; active: boolean; disabled: boolean }) => (
  <button type="button" className={cx(ui.tile, active && ui.on)} aria-pressed={active} disabled={disabled} onClick={() => setAnimType(type)}>
    <span
      className={css.demo}
      data-type={type ?? 'none'}
      style={type && type !== 'draw' ? { animation: `dy-${type} 1.8s ${type === 'spin' ? 'linear' : 'ease-in-out'} infinite` } : undefined}
    />
    {type ? t.types[type] : t.none}
  </button>
);

export function AnimationPanel() {
  const nodes = useEditor((s) => s.nodes);
  const selection = useEditor((s) => s.selection);
  const selected = useMemo(() => selectedNodes({ nodes, selection }), [nodes, selection]);
  const [first] = selected;
  const anim = first?.anim;
  const seconds = (v: number) => `${String(v).replace('.', ',')}s`;
  return (
    <div className={ui.section}>
      <h2 className={ui.title}>{!first ? t.pickLayer : selected.length > 1 ? az.props.layerCount(selected.length) : first.name}</h2>
      <div className={cx(ui.grid2, css.presets)}>
        {[null, ...ANIM_TYPES].map((type) => (
          <Preset key={type} type={type} active={!!first && (anim?.type ?? null) === type} disabled={!first} />
        ))}
      </div>
      {anim && (
        <>
          <Range label={t.duration} labelWidth={74} min={0.2} max={4} step={0.1} value={anim.duration} text={seconds(anim.duration)} onChange={(duration) => patchAnim({ duration }, 'duration')} />
          <Range label={t.delay} labelWidth={74} min={0} max={3} step={0.1} value={anim.delay} text={seconds(anim.delay)} onChange={(delay) => patchAnim({ delay }, 'delay')} />
          <Check label={t.loop} checked={anim.loop} onChange={(loop) => patchAnim({ loop })} />
          <Button disabled={selected.length < 2} onClick={staggerSelected}>
            {t.stagger}
          </Button>
        </>
      )}
    </div>
  );
}
