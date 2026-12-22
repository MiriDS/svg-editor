import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { currentFrame, onFrame, progress, seek } from '../canvas/player';
import { shiftLayer } from '../core/lottie/transform';
import type { Lottie } from '../core/lottie/types';
import { r2 } from '../core/path/serialize';
import { az } from '../i18n/az';
import { replay, setDelay } from '../store/document';
import { commitSince, takeSnapshot } from '../store/history';
import { editLottie } from '../store/lottie';
import { select, selectLayer } from '../store/selection';
import { get, set, useEditor, type State } from '../store/state';
import { Button, cx } from '../ui/controls';
import ui from '../ui/ui.module.css';
import { layerName, layerType } from './LottieLayers';
import css from './Timeline.module.css';

const t = az.timeline;
const LENGTH = 4;
const MAX_DELAY = 3.8;

const decimal = (v: number) => String(r2(v)).replace('.', ',');

interface BarProps {
  name: string;
  text: string;
  label: string;
  selected: boolean;
  loop?: boolean;
  /** Sahənin 0–1 hissəsi. */
  start: number;
  width: number;
  /** Saniyə. */
  value: number;
  max: number;
  onPick: () => void;
  onStep: (direction: number, big: boolean) => void;
  /** Sürüşdürmə başlayanda çağırılır, hər hərəkət üçün yeni vəziyyət qaytaran funksiya verir. */
  onDrag: () => (delta: number) => Partial<State>;
}

function Bar(p: BarProps) {
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    const el = e.currentTarget;
    const width = el.parentElement!.getBoundingClientRect().width || 1;
    const x = e.clientX;
    p.onPick();
    set({ playing: false });
    const before = takeSnapshot();
    const change = p.onDrag();
    let moved = false;
    el.setPointerCapture(e.pointerId);
    const move = (q: globalThis.PointerEvent) => {
      if (!moved && Math.abs(q.clientX - x) < 3) return;
      moved = true;
      set(change((q.clientX - x) / width));
    };
    const end = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('lostpointercapture', end);
      if (moved) commitSince(before);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('lostpointercapture', end);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    p.onStep(e.key === 'ArrowRight' ? 1 : -1, e.shiftKey);
  };
  return (
    <div className={cx(css.row, p.selected && css.selected)}>
      <button type="button" className={css.name} onClick={p.onPick}>
        {p.name}
      </button>
      <div className={css.track}>
        <div
          className={cx(css.bar, p.loop && css.loop)}
          style={{ left: `${p.start * 100}%`, width: `${p.width * 100}%` }}
          role="slider"
          tabIndex={0}
          aria-label={p.label}
          aria-valuemin={0}
          aria-valuemax={p.max}
          aria-valuenow={p.value}
          aria-valuetext={t.seconds(decimal(p.value))}
          onPointerDown={down}
          onKeyDown={key}
        >
          {p.text}
        </div>
      </div>
    </div>
  );
}

const Scale = ({ length }: { length: number }) => (
  <div className={cx(css.scale, 'num')} aria-hidden="true">
    <div>
      {[0, 1, 2, 3].map((i) => (
        <span key={i}>{decimal((length * i) / 4)}s</span>
      ))}
    </div>
  </div>
);

const clampDelay = (v: number) => Math.max(0, Math.min(MAX_DELAY, Math.round(v * 20) / 20));

function SvgTracks() {
  const nodes = useEditor((s) => s.nodes);
  const selection = useEditor((s) => s.selection);
  const playing = useEditor((s) => s.playing);
  const animated = nodes.filter((n) => n.anim && !n.hidden);
  return (
    <div className={cx(css.tracks, ui.scroll)}>
      <Scale length={LENGTH} />
      {animated.map((n) => {
        const a = n.anim!;
        const rest = 1 - a.delay / LENGTH;
        return (
          <Bar
            key={n.id}
            name={n.kind === 'text' ? n.text : n.name}
            text={az.anim.types[a.type]}
            label={t.delayOf(n.name)}
            selected={selection.includes(n.id)}
            loop={a.loop}
            start={a.delay / LENGTH}
            width={a.loop ? rest : Math.min(a.duration / LENGTH, rest)}
            value={a.delay}
            max={MAX_DELAY}
            onPick={() => select([n.id])}
            onStep={(d, big) => setDelay(n.id, a.delay + d * (big ? 0.5 : 0.05), `delay-${n.id}`)}
            onDrag={() => {
              const all = get().nodes;
              return (delta) => ({
                nodes: all.map((x) => (x.id === n.id ? { ...x, anim: { ...a, delay: clampDelay(a.delay + delta * LENGTH) } } : x)),
              });
            }}
          />
        );
      })}
      {!animated.length && <p className={ui.note} style={{ margin: '20px 14px' }}>{t.empty}</p>}
      {playing && (
        <div className={css.playhead}>
          <div className={css.running} />
        </div>
      )}
    </div>
  );
}

function FrameCounter() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => onFrame(() => void (ref.current!.textContent = t.frameAt(currentFrame()))), []);
  return <span className="num" ref={ref} />;
}

/** Kadr hər 16 ms-də dəyişir, ona görə göstəricilər React-siz yenilənir. */
function Scrubber() {
  const input = useRef<HTMLInputElement>(null);
  const head = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      onFrame(() => {
        const p = progress();
        input.current!.value = String(p * 1000);
        input.current!.setAttribute('aria-valuetext', t.frameAt(currentFrame()));
        head.current!.style.left = `${p * 100}%`;
      }),
    [],
  );
  return (
    <>
      <label className={css.row}>
        <span className={cx(css.name, ui.note)} style={{ height: 'auto' }}>{t.frame}</span>
        <input ref={input} type="range" min={0} max={1000} defaultValue={0} aria-label={t.frameLabel} onInput={(e) => seek(e.currentTarget.valueAsNumber / 1000)} />
      </label>
      <div className={cx(css.playhead, css.frame)}>
        <div ref={head} />
      </div>
    </>
  );
}

function LottieTracks({ lottie: d }: { lottie: Lottie }) {
  const selected = useEditor((s) => s.layer);
  const span = d.op - d.ip;
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  return (
    <div className={cx(css.tracks, ui.scroll)}>
      <Scale length={span / d.fr} />
      <Scrubber />
      {d.layers.map((l, i) => {
        const start = Math.min(0.99, clamp((l.ip - d.ip) / span));
        const value = r2((l.ip - d.ip) / d.fr);
        return (
          <Bar
            key={i}
            name={layerName(l)}
            text={layerType(l)}
            label={t.startOf(layerName(l))}
            selected={selected === i}
            start={start}
            width={Math.max(0.01, clamp((l.op - d.ip) / span) - start)}
            value={value}
            max={Math.max(value, r2(span / d.fr))}
            onPick={() => selectLayer(i)}
            onStep={(step, big) => editLottie((q) => shiftLayer(q.layers[i], step * (big ? 10 : 1)), `shift-${i}`, { layer: i, playing: false })}
            onDrag={() => {
              const source = get().lottie!;
              return (delta) => {
                const next = structuredClone(source.layers[i]);
                shiftLayer(next, Math.round(delta * span));
                return { lottie: { ...source, layers: source.layers.map((x, k) => (k === i ? next : x)) } };
              };
            }}
          />
        );
      })}
    </div>
  );
}

export function Timeline() {
  const visible = useEditor((s) => !!s.lottie || s.rightTab === 'animation');
  const lottie = useEditor((s) => s.lottie);
  const playing = useEditor((s) => s.playing);
  if (!visible) return null;
  const toggle = () => (playing || lottie ? set({ playing: !playing }) : replay());
  return (
    <section className={css.timeline} aria-label={t.label}>
      <div className={css.head}>
        <Button primary icon={playing ? 'stop' : 'play'} onClick={toggle}>
          {playing ? t.stop : t.play}
        </Button>
        <h2>{t.label}</h2>
        {lottie && <FrameCounter />}
        <span className="num">{t.seconds(lottie ? decimal((lottie.op - lottie.ip) / lottie.fr) : '4,0')}</span>
      </div>
      {lottie ? <LottieTracks lottie={lottie} /> : <SvgTracks />}
    </section>
  );
}
