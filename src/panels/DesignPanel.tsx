import { useMemo, useState } from 'react';
import { DEFAULT_COLOR, nodesBox } from '../core/node';
import { scale, translate } from '../core/path/matrix';
import { anchors } from '../core/path/nodes';
import { r2 } from '../core/path/serialize';
import type { Gradient, Node, TextNode } from '../core/types';
import { az } from '../i18n/az';
import {
  alignSelected, combineSelected, deleteSelectedPoint, flip, outlineSelected, paletteOf, patchSelected, rotateSelected, setSelectedPointType,
  simplifySelected, transformSelected, type Align,
} from '../store/document';
import { selectedNodes } from '../store/selection';
import { get, set, useEditor } from '../store/state';
import { Button, ColorField, ColorInput, IconButton, NumberField, Range, Segmented, Select } from '../ui/controls';
import { Icon } from '../ui/Icon';
import ui from '../ui/ui.module.css';
import { DocumentPanel } from './DocumentPanel';
import css from './Panels.module.css';

const t = az.props;

export function selectionName(nodes: Node[]): string {
  const [n] = nodes;
  if (nodes.length === 1) return n.kind === 'text' ? t.text : n.name;
  return n.group && nodes.every((x) => x.group === n.group) ? n.group : t.count(nodes.length);
}

const ALIGNS = ['left', 'centerX', 'right', 'top', 'centerY', 'bottom', 'distributeX', 'distributeY'] as const satisfies Align[];
const alignIcon = (a: Align) => (a.startsWith('distribute') ? (a as 'distributeX') : (`align${a[0].toUpperCase()}${a.slice(1)}` as 'alignLeft'));

function Geometry({ nodes }: { nodes: Node[] }) {
  // Dönmə nisbidir: seçim başqa cür dəyişən kimi sahə yenidən 0 olur.
  const [turn, setTurn] = useState<{ angle: number; after: Node[] } | null>(null);
  const all = useEditor((s) => s.nodes);
  const angle = turn?.after === all ? turn.angle : 0;
  const b = nodesBox(nodes)!;
  return (
    <div className={ui.section}>
      <h2 className={ui.title}>{selectionName(nodes)}</h2>
      <div className={ui.grid2}>
        <NumberField mark="X" label={t.x} value={r2(b.x)} onChange={(v) => transformSelected(translate(v - b.x, 0), 'x')} />
        <NumberField mark="Y" label={t.y} value={r2(b.y)} onChange={(v) => transformSelected(translate(0, v - b.y), 'y')} />
        <NumberField mark="E" label={t.width} min={0.01} step={0.01} value={r2(b.w)} onChange={(v) => b.w && transformSelected(scale(v / b.w, 1, b.x, b.y), 'w')} />
        <NumberField mark="H" label={t.height} min={0.01} step={0.01} value={r2(b.h)} onChange={(v) => b.h && transformSelected(scale(1, v / b.h, b.x, b.y), 'h')} />
        <NumberField
          mark="°"
          label={t.rotation}
          value={angle}
          onChange={(v) => {
            rotateSelected(v - angle, 'rotate');
            setTurn({ angle: v, after: get().nodes });
          }}
        />
        <div className={ui.grid2} style={{ gap: 6 }}>
          <Button aria-label={t.flipX} title={t.flipX} onClick={() => flip('x')}>
            <Icon name="flipX" />
          </Button>
          <Button aria-label={t.flipY} title={t.flipY} onClick={() => flip('y')}>
            <Icon name="flipY" />
          </Button>
        </div>
      </div>
      <div className={css.align}>
        {ALIGNS.map((a) => (
          <IconButton key={a} icon={alignIcon(a)} label={t.align[a]} disabled={a.startsWith('distribute') && nodes.length < 3} onClick={() => alignSelected(a)} />
        ))}
      </div>
    </div>
  );
}

const FONTS = {
  'Inter, Arial, sans-serif': 'Inter',
  'Georgia, serif': 'Georgia',
  'JetBrains Mono, monospace': 'JetBrains Mono',
  'Arial, sans-serif': 'Arial',
};

const TextSection = ({ node }: { node: TextNode }) => (
  <div className={ui.section}>
    <h2>{t.text}</h2>
    <input className={ui.input} aria-label={t.textContent} value={node.text} onChange={(e) => patchSelected({ text: e.target.value }, 'text')} />
    <div className={ui.row}>
      <Select label={t.font} options={FONTS} value={node.fontFamily as keyof typeof FONTS} onChange={(fontFamily) => patchSelected({ fontFamily })} />
      <Select
        label={t.weight}
        width={104}
        options={{ '400': t.weights[400], '600': t.weights[600], '800': t.weights[800] }}
        value={node.fontWeight as '400' | '600' | '800'}
        onChange={(fontWeight) => patchSelected({ fontWeight })}
      />
    </div>
    <Button onClick={outlineSelected}>{t.outline}</Button>
  </div>
);

const Booleans = () => (
  <div className={ui.section}>
    <h2>{t.combine}</h2>
    <div className={css.booleans}>
      {(['unite', 'subtract', 'intersect', 'exclude'] as const).map((op) => (
        <button key={op} type="button" className={ui.tile} onClick={() => combineSelected(op)}>
          <Icon name={op} size={24} />
          {t[op]}
        </button>
      ))}
    </div>
  </div>
);

function Points({ count }: { count: number }) {
  const none = useEditor((s) => s.point === null);
  return (
    <div className={ui.section}>
      <h2>{t.nodes(count)}</h2>
      <div className={ui.grid2} style={{ gap: 6 }}>
        <Button disabled={none} onClick={() => setSelectedPointType('smooth')}>{t.smooth}</Button>
        <Button disabled={none} onClick={() => setSelectedPointType('corner')}>{t.corner}</Button>
        <Button disabled={none} onClick={deleteSelectedPoint}>{t.deletePoint}</Button>
        <Button onClick={simplifySelected}>{t.simplify}</Button>
      </div>
    </div>
  );
}

type FillType = keyof typeof t.fillTypes;
const DEFAULT_GRADIENT: Gradient = { type: 'linear', from: '#ffc02e', to: '#d8283f', angle: 90 };

function Fill({ node }: { node: Node }) {
  const nodes = useEditor((s) => s.nodes);
  const palette = useMemo(() => paletteOf(nodes), [nodes]);
  const current = useEditor((s) => s.color);
  const g = node.gradient ?? DEFAULT_GRADIENT;
  const type: FillType = node.gradient?.type ?? (node.fill === 'none' ? 'none' : 'solid');
  const setGradient = (patch: Partial<Gradient>, key: string | null = null) =>
    patchSelected((n) => ({ gradient: { ...(n.gradient ?? { ...g, from: n.fill === 'none' ? g.from : n.fill }), ...patch }, fill: n.fill === 'none' ? g.from : n.fill }), key);
  const setFill = (fill: string, key: string | null = null) => {
    patchSelected({ fill, gradient: null }, key);
    set({ color: fill });
  };
  const setType = (next: FillType) => {
    if (next === 'none') patchSelected({ fill: 'none', gradient: null });
    else if (next === 'solid') patchSelected((n) => ({ gradient: null, fill: n.fill === 'none' ? current : n.fill }));
    else setGradient({ type: next });
  };
  return (
    <div className={ui.section}>
      <h2>{t.fill}</h2>
      <Segmented label={t.fill} value={type} onChange={setType} options={(Object.keys(t.fillTypes) as FillType[]).map((value) => ({ value, label: t.fillTypes[value] }))} />
      {type === 'solid' && <ColorField label={t.fillColor} value={node.fill} onChange={(v) => setFill(v, 'fill')} />}
      {node.gradient && (
        <div className={ui.row}>
          <ColorInput label={t.from} value={g.from} onChange={(from) => setGradient({ from }, 'from')} />
          <div className={css.gradient} style={{ background: `linear-gradient(90deg, ${g.from}, ${g.to})` }} />
          <ColorInput label={t.to} value={g.to} onChange={(to) => setGradient({ to }, 'to')} />
        </div>
      )}
      {type === 'linear' && <Range label={t.angle} min={0} max={360} value={Math.round(g.angle)} text={`${Math.round(g.angle)}°`} onChange={(angle) => setGradient({ angle }, 'angle')} />}
      <div className={ui.swatches}>
        {palette.map((c) => (
          <button key={c} type="button" className={ui.swatch} style={{ background: c }} aria-label={t.useColor(c)} title={c} onClick={() => setFill(c)} />
        ))}
      </div>
    </div>
  );
}

function Stroke({ node: n }: { node: Node }) {
  const on = n.stroke !== 'none';
  const width = useEditor((s) => s.doc.w);
  const toggle = () => patchSelected(on ? { stroke: 'none' } : { stroke: DEFAULT_COLOR.toLowerCase(), strokeWidth: Math.max(1, r2(width / 100)) });
  return (
    <div className={ui.section}>
      <div className={ui.between}>
        <h2>{t.stroke}</h2>
        <button type="button" className={ui.chip} aria-label={`${t.stroke}: ${on ? t.removeStroke : t.addStroke}`} onClick={toggle}>
          {on ? t.removeStroke : t.addStroke}
        </button>
      </div>
      {on && (
        <>
          <ColorField label={t.strokeColor} value={n.stroke} onChange={(stroke) => patchSelected({ stroke }, 'stroke')}>
            <NumberField bare label={t.strokeWidth} min={0} step={0.5} width={68} value={r2(n.strokeWidth)} onChange={(strokeWidth) => patchSelected({ strokeWidth }, 'strokeWidth')} />
          </ColorField>
          <div className={css.three}>
            <Select visible label={t.cap} options={t.caps} value={n.cap} onChange={(cap) => patchSelected({ cap })} />
            <Select visible label={t.join} options={t.joins} value={n.join} onChange={(join) => patchSelected({ join })} />
            <Select
              visible
              label={t.dash}
              options={{ '0': t.dashes[0], '1': t.dashes[1], '3': t.dashes[3] }}
              value={`${n.dash}`}
              onChange={(v) => patchSelected({ dash: +v as Node['dash'] })}
            />
          </div>
        </>
      )}
    </div>
  );
}

export function DesignPanel() {
  const nodes = useEditor((s) => s.nodes);
  const selection = useEditor((s) => s.selection);
  const nodeTool = useEditor((s) => s.tool === 'node');
  const selected = useMemo(() => selectedNodes({ nodes, selection }), [nodes, selection]);
  const [first] = selected;
  if (!first) return <DocumentPanel />;
  const single = selected.length === 1;
  const opacity = Math.round(first.opacity * 100);
  // Seçim dəyişəndə sahələrin yarımçıq mətni qalmasın.
  return (
    <div key={selection.join()}>
      <Geometry nodes={selected} />
      {single && first.kind === 'text' && <TextSection node={first} />}
      {!single && <Booleans />}
      {single && nodeTool && first.kind === 'path' && <Points count={anchors(first.segs).length} />}
      <Fill node={first} />
      <Stroke node={first} />
      <div className={ui.section}>
        <Range strong label={t.opacity} min={0} max={100} value={opacity} text={`${opacity}%`} onChange={(v) => patchSelected({ opacity: v / 100 }, 'opacity')} />
      </div>
    </div>
  );
}
