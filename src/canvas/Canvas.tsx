import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type PointerEvent } from 'react';
import { az } from '../i18n/az';
import { takeDrag } from '../library/drag';
import { insertFile, openFile } from '../store/files';
import { get, say, set, useEditor, type State } from '../store/state';
import { panBy, resizeView, zoomBy } from '../store/view';
import { cx } from '../ui/controls';
import ui from '../ui/ui.module.css';
import { Backdrop } from './Backdrop';
import { CanvasBars } from './CanvasBars';
import css from './Canvas.module.css';
import { Overlay } from './Overlay';
import { attachPlayer, sync } from './player';
import { Shapes } from './Shapes';
import { isSpaceHeld } from './shortcuts';
import { activeTool, handTool } from './tools';
import type { Drag, Pointer } from './tools/types';

const DRAG_PX = 3;

interface Active {
  id: number;
  x: number;
  y: number;
  moved: boolean;
  drag: Drag | null;
  /** Basılma anındakı vəziyyət: ikinci barmaq toxunanda hərəkət ləğv olunur. */
  before: State;
}

type Touches = Map<number, { x: number; y: number }>;

function LottieHost() {
  const ref = useRef<SVGGElement>(null);
  const lottie = useEditor((s) => s.lottie);
  const playing = useEditor((s) => s.playing);
  const layer = useEditor((s) => s.layer);
  useEffect(() => attachPlayer(ref.current!), []);
  useLayoutEffect(sync, [lottie, playing, layer]);
  return <g ref={ref} />;
}

function World() {
  const transform = useEditor((s) => `scale(${s.zoom}) translate(${-s.panX} ${-s.panY})`);
  const lottie = useEditor((s) => !!s.lottie);
  return <g transform={transform}>{lottie ? <LottieHost /> : <Shapes />}</g>;
}

export function Canvas() {
  const svg = useRef<SVGSVGElement>(null);
  const active = useRef<Active | null>(null);
  const touches = useRef<Touches>(new Map());
  const [dropping, setDropping] = useState(false);
  const cursor = useEditor((s) => activeTool(s).cursor);

  const toDoc = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    const { zoom, panX, panY } = get();
    return { x: (e.clientX - r.left) / zoom + panX, y: (e.clientY - r.top) / zoom + panY };
  };
  const pointer = (e: { clientX: number; clientY: number; shiftKey: boolean; altKey: boolean }, target: Element): Pointer => ({
    ...toDoc(e),
    clientX: e.clientX,
    clientY: e.clientY,
    shift: e.shiftKey,
    alt: e.altKey,
    target,
  });

  useEffect(() => {
    const el = svg.current!;
    const observer = new ResizeObserver(([e]) => resizeView(e.contentRect.width, e.contentRect.height));
    observer.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : 1;
      if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * unit)) * 0.01), toDoc(e));
      else panBy(e.deltaX * unit, e.deltaY * unit);
    };
    // React `wheel` hadisəsini passiv dinləyir, preventDefault isə səhifənin böyüməsinin qarşısını alır.
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener('wheel', wheel);
    };
  }, []);

  const cancel = () => {
    if (active.current) set(active.current.before);
    active.current = null;
  };

  const down = (e: PointerEvent) => {
    if (e.button > 1) return;
    svg.current!.focus({ preventScroll: true });
    svg.current!.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.current.size > 1) return cancel();
    }
    if (active.current) return;
    const before = get();
    const p = pointer(e, e.target as Element);
    const tool = e.button === 1 || isSpaceHeld() ? handTool : activeTool(before);
    // SVG animasiyası gedəndə ilk klik onu yalnız dayandırır.
    if (before.playing && !before.lottie && tool !== handTool) return set({ playing: false });
    active.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, drag: tool.down(p) ?? null, before };
  };

  const pinch = (e: PointerEvent) => {
    const all = touches.current;
    const other = [...all].find(([id]) => id !== e.pointerId)?.[1];
    const old = all.get(e.pointerId)!;
    const now = { x: e.clientX, y: e.clientY };
    all.set(e.pointerId, now);
    if (!other) return;
    const distance = (p: { x: number; y: number }) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
    panBy((old.x - now.x) / 2, (old.y - now.y) / 2);
    zoomBy(distance(now) / distance(old), toDoc({ clientX: (now.x + other.x) / 2, clientY: (now.y + other.y) / 2 }));
  };

  const move = (e: PointerEvent) => {
    if (touches.current.size > 1 && touches.current.has(e.pointerId)) return pinch(e);
    const a = active.current;
    const p = pointer(e, e.target as Element);
    if (!a) return activeTool(get()).hover?.(p);
    if (a.id !== e.pointerId) return;
    if (!a.moved && Math.hypot(e.clientX - a.x, e.clientY - a.y) < DRAG_PX) return;
    a.moved = true;
    a.drag?.move?.(p);
  };

  const up = (e: PointerEvent) => {
    touches.current.delete(e.pointerId);
    const a = active.current;
    if (!a || a.id !== e.pointerId) return;
    active.current = null;
    a.drag?.end?.(pointer(e, e.target as Element), a.moved);
  };

  const drop = async (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    const at = toDoc(e);
    const file = e.dataTransfer.files[0];
    const { nodes, lottie } = get();
    if (!file) return takeDrag()?.(at);
    if (nodes.length || lottie) return insertFile(file, at);
    const error = await openFile(file);
    if (error) say(error);
  };

  return (
    <div
      className={css.area}
      onDragOver={(e) => {
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Element)) setDropping(false);
      }}
      onDrop={drop}
    >
      <svg
        ref={svg}
        className={css.svg}
        role="application"
        aria-label={az.canvas.label}
        tabIndex={0}
        style={{ cursor }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={(e) => {
          touches.current.delete(e.pointerId);
          if (active.current?.id === e.pointerId) cancel();
        }}
        onDoubleClick={(e) => activeTool(get()).doubleClick?.(pointer(e, document.elementFromPoint(e.clientX, e.clientY) ?? svg.current!))}
      >
        <Backdrop />
        <World />
        <Overlay />
      </svg>
      <CanvasBars />
      {dropping && <div className={cx(css.drop, ui.note)}>{az.canvas.drop}</div>}
    </div>
  );
}
