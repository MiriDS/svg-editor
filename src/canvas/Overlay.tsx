import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { nodesBox } from '../core/node';
import { anchors, twins } from '../core/path/nodes';
import { r2, toPath } from '../core/path/serialize';
import type { Box, PathNode } from '../core/types';
import { selectedNodes } from '../store/selection';
import { toScreen, useEditor } from '../store/state';
import css from './Canvas.module.css';

type View = { zoom: number; panX: number; panY: number };

const HANDLES: [number, number, string][] = [
  [0, 0, 'nwse'], [0.5, 0, 'ns'], [1, 0, 'nesw'], [1, 0.5, 'ew'], [1, 1, 'nwse'], [0.5, 1, 'ns'], [0, 1, 'nesw'], [0, 0.5, 'ew'],
];
/** Kiçik çərçivədə orta tutacaqlar künclərə mane olmasın. */
const MIN_FOR_MIDDLE = 26;

function SelectionBox({ box, view, cornersOnly }: { box: Box; view: View; cornersOnly: boolean }) {
  const [x, y] = toScreen(view, box.x, box.y);
  const w = box.w * view.zoom;
  const h = box.h * view.zoom;
  const cx = x + w / 2;
  const label = `${r2(box.w)} × ${r2(box.h)}`;
  const labelWidth = label.length * 6.8 + 14;
  return (
    <>
      <rect data-box="1" className={css.box} x={x} y={y} width={w} height={h} />
      <rect className={css.line} x={x} y={y} width={w} height={h} />
      <line className={css.line} x1={cx} y1={y} x2={cx} y2={y - 24} />
      <g data-handle="rotate" className={css.handle} style={{ cursor: 'grab' }}>
        <circle className={css.touch} cx={cx} cy={y - 30} r="20" />
        <circle cx={cx} cy={y - 24} r="5" />
      </g>
      {HANDLES.filter(
        ([hx, hy]) => (hx !== 0.5 || (!cornersOnly && w > MIN_FOR_MIDDLE)) && (hy !== 0.5 || (!cornersOnly && h > MIN_FOR_MIDDLE)),
      ).map(([hx, hy, cursor]) => (
        <g key={`${hx},${hy}`} data-handle={`${hx},${hy}`} className={css.handle} style={{ cursor: `${cursor}-resize` }}>
          <circle className={css.touch} cx={x + w * hx + (hx - 0.5) * 16} cy={y + h * hy + (hy - 0.5) * 16} r="16" />
          <rect x={x + w * hx - 5} y={y + h * hy - 5} width="10" height="10" rx="1.5" />
        </g>
      ))}
      <g pointerEvents="none">
        <rect x={cx - labelWidth / 2} y={y + h + 11} width={labelWidth} height="20" rx="4" fill="var(--accent)" />
        <text className="num" x={cx} y={y + h + 25} textAnchor="middle" fontWeight="500" fontSize="11" fill="#fff">
          {label}
        </text>
      </g>
    </>
  );
}

function NodeHandles({ node, point, view }: { node: PathNode; point: number | null; view: View }) {
  const active = point === null ? [] : twins(node.segs, point);
  const arms: { key: string; from: [number, number]; to: [number, number] }[] = [];
  let previous: [number, number] = [0, 0];
  node.segs.forEach((s, i) => {
    if (s[0] === 'Z') return;
    const end: [number, number] = s[0] === 'C' ? [s[5], s[6]] : [s[1], s[2]];
    if (s[0] === 'C') {
      if (active.includes(i - 1)) arms.push({ key: `${i}:1`, from: toScreen(view, ...previous), to: toScreen(view, s[1], s[2]) });
      if (active.includes(i)) arms.push({ key: `${i}:2`, from: toScreen(view, ...end), to: toScreen(view, s[3], s[4]) });
    }
    previous = end;
  });
  return (
    <>
      <path
        className={css.outline}
        transform={`scale(${view.zoom}) translate(${-view.panX} ${-view.panY})`}
        d={toPath(node.segs, 3)}
      />
      {arms.map(({ key, from, to }) => (
        <g key={key}>
          <line className={css.line} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />
          <g data-anchor={key} className={css.handle} style={{ cursor: 'move' }}>
            <circle className={css.touch} cx={to[0]} cy={to[1]} r="16" />
            <circle cx={to[0]} cy={to[1]} r="4.5" />
          </g>
        </g>
      ))}
      {anchors(node.segs).map((a) => {
        const [x, y] = toScreen(view, a.x, a.y);
        return (
          <g key={a.index} data-anchor={`${a.index}:0`} className={css.handle} style={{ cursor: 'move' }}>
            <circle className={css.touch} cx={x} cy={y} r="14" />
            <circle cx={x} cy={y} r="5" style={active.includes(a.index) ? { fill: 'var(--accent)' } : undefined} />
          </g>
        );
      })}
    </>
  );
}

const FILLED = new Set(['rect', 'ellipse', 'polygon', 'star']);

/** Seçim çərçivəsi, düyünlər, qələm, bələdçi xətlər: hamısı ekran koordinatında. */
export function Overlay() {
  const s = useEditor(
    useShallow(({ nodes, selection, lottie, layer, layerBox, point, tool, playing, draft, pen, marquee, guides, zoom, panX, panY, viewW, viewH }) => ({
      nodes, selection, lottie, layer, layerBox, point, tool, playing, draft, pen, marquee, guides, zoom, panX, panY, viewW, viewH,
    })),
  );
  const { nodes, selection } = s;
  const selected = useMemo(() => selectedNodes({ nodes, selection }), [nodes, selection]);
  const box = s.lottie ? (s.layer === null ? null : s.layerBox) : nodesBox(selected);
  const edited = s.tool === 'node' && selected.length === 1 && selected[0].kind === 'path' ? selected[0] : null;
  const marquee = s.marquee && { origin: toScreen(s, s.marquee.x, s.marquee.y), w: s.marquee.w * s.zoom, h: s.marquee.h * s.zoom };
  return (
    <>
      {s.draft && (
        <path
          className={css.draft}
          transform={`scale(${s.zoom}) translate(${-s.panX} ${-s.panY})`}
          d={s.draft}
          fill={FILLED.has(s.tool) ? 'rgb(255 255 255 / 0.35)' : 'none'}
        />
      )}
      {s.guides.map(([axis, v]) => {
        const [x, y] = toScreen(s, v, v);
        return axis === 'x' ? (
          <line key="x" className={css.guide} x1={x} x2={x} y1={0} y2={s.viewH} />
        ) : (
          <line key="y" className={css.guide} y1={y} y2={y} x1={0} x2={s.viewW} />
        );
      })}
      {box && s.tool === 'select' && !s.playing && !s.marquee && <SelectionBox box={box} view={s} cornersOnly={!!s.lottie} />}
      {edited && !s.playing && <NodeHandles node={edited} point={s.point} view={s} />}
      {s.pen?.map((p, i) => {
        const [x, y] = toScreen(s, p.x, p.y);
        return <circle key={i} cx={x} cy={y} r="5" className={css.penPoint} />;
      })}
      {marquee && <rect className={css.marquee} x={marquee.origin[0]} y={marquee.origin[1]} width={marquee.w} height={marquee.h} />}
    </>
  );
}
