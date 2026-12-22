import { useMemo } from 'react';
import { frameSvg } from '../canvas/player';
import { collectColors } from '../core/lottie/colors';
import { firstValue, isAnimated, layerPosition, moveLayer, peakValue, rotateLayer, rotationKey, scaleLayer, setLayerOpacity } from '../core/lottie/transform';
import type { Layer, Lottie } from '../core/lottie/types';
import { r2, roundTo } from '../core/path/serialize';
import { az } from '../i18n/az';
import { openSvg } from '../store/files';
import { editLayer, editLottie, recolorLottie } from '../store/lottie';
import { get, say, useEditor } from '../store/state';
import { Button, NumberField, Palette, Range } from '../ui/controls';
import { Icon } from '../ui/Icon';
import ui from '../ui/ui.module.css';
import { issueText, layerName, layerType } from './LottieLayers';
import css from './Panels.module.css';

const t = az.lottie;
const MAX_COLORS = 32;

function LayerSections({ layer: l, index, lottie }: { layer: Layer; index: number; lottie: Lottie }) {
  const [x, y] = layerPosition(l).map(r2);
  const size = r2(l.ks.s ? peakValue(l.ks.s) : 100);
  const rotation = r2(firstValue(l.ks[rotationKey(l)])[0]);
  const opacity = Math.round(l.ks.o ? peakValue(l.ks.o) : 100);
  const colors = useMemo(() => collectColors([l], lottie.assets).slice(0, MAX_COLORS), [l, lottie.assets]);
  const issues = issueText(l);
  const { p, s, r, rz, o } = l.ks;
  const seconds = (frame: number) => r2((frame - lottie.ip) / lottie.fr);
  return (
    <>
      <div className={ui.section}>
        <div className={ui.row} style={{ alignItems: 'baseline' }}>
          <h2 className={ui.title}>{layerName(l)}</h2>
          <span className={ui.note}>{layerType(l)}</span>
        </div>
        <div className={ui.grid2}>
          <NumberField mark="X" label={az.props.x} value={x} onChange={(v) => editLayer((q) => moveLayer(q, v - layerPosition(q)[0], 0), 'x')} />
          <NumberField mark="Y" label={az.props.y} value={y} onChange={(v) => editLayer((q) => moveLayer(q, 0, v - layerPosition(q)[1]), 'y')} />
          <NumberField mark="%" label={t.scale} min={0.1} step={0.1} value={size} onChange={(v) => editLayer((q) => scaleLayer(q, v / ((q.ks.s ? peakValue(q.ks.s) : 100) || 100)), 'scale')} />
          <NumberField mark="°" label={t.rotation} value={rotation} onChange={(v) => editLayer((q) => rotateLayer(q, v - firstValue(q.ks[rotationKey(q)])[0]), 'rotation')} />
        </div>
        {/* 0 bütün açar kadrları silərdi, ona görə hədd 1%-dir. */}
        <Range label={az.props.opacity} min={1} max={100} value={opacity} text={`${opacity}%`} onChange={(v) => editLayer((q) => setLayerOpacity(q, v), 'opacity')} />
        {[p, s, r, rz, o].some(isAnimated) && <p className={ui.note}>{t.animated}</p>}
      </div>
      <div className={ui.section}>
        <h2>{t.layerColors}</h2>
        {colors.length ? (
          <Palette colors={colors} onReplace={(from, to, key) => recolorLottie(from, to, index, `layer-${key}`)} />
        ) : (
          <p className={ui.note}>{t.noColors}</p>
        )}
      </div>
      <div className={ui.section}>
        <h2>{t.layerTime}</h2>
        <div className={ui.grid2}>
          <NumberField label={t.start} step={0.1} value={seconds(l.ip)} onChange={(v) => editLayer((q, d) => (q.ip = Math.min(q.op - 1, d.ip + v * d.fr)), 'in')} />
          <NumberField label={t.end} step={0.1} value={seconds(l.op)} onChange={(v) => editLayer((q, d) => (q.op = Math.max(q.ip + 1, d.ip + v * d.fr)), 'out')} />
        </div>
      </div>
      {issues && (
        <div className={ui.section}>
          <div className={css.warn}>
            <Icon name="warning" />
            <span>{t.hasIssues(issues)}</span>
          </div>
        </div>
      )}
    </>
  );
}

function openFrame() {
  const svg = frameSvg();
  try {
    if (svg) openSvg(svg, `${get().doc.name}-${az.frameSuffix}`);
  } catch (e) {
    say((e as Error).message);
  }
}

export function LottiePanel({ lottie: d }: { lottie: Lottie }) {
  const index = useEditor((s) => s.layer);
  const baseFps = useEditor((s) => s.doc.baseFps) ?? d.fr;
  const colors = useMemo(() => collectColors(d.layers, d.assets).slice(0, MAX_COLORS), [d.layers, d.assets]);
  const speed = r2(d.fr / baseFps);
  const layer = index === null ? null : d.layers[index];
  const setRate = (fr: number) => editLottie((q) => void (q.fr = roundTo(fr, 3)), 'speed');
  return (
    <div className={css.lottie}>
      {layer && index !== null && <LayerSections key={index} layer={layer} index={index} lottie={d} />}
      <div className={ui.section}>
        <h2 className={ui.title}>{t.animation}</h2>
        <Range label={t.speed} labelWidth={58} min={0.25} max={3} step={0.05} value={speed} text={`${String(speed).replace('.', ',')}×`} onChange={(v) => setRate(baseFps * v)} />
        <div className={ui.grid2}>
          <NumberField label={t.duration} min={0.1} step={0.1} value={r2((d.op - d.ip) / d.fr)} onChange={(v) => setRate((d.op - d.ip) / v)} />
          <NumberField label={t.fps} readOnly value={r2(d.fr)} onChange={() => {}} />
          <NumberField label={t.firstFrame} min={0} max={d.op - 1} value={r2(d.ip)} onChange={(v) => editLottie((q) => void (q.ip = v), 'first')} />
          <NumberField label={t.lastFrame} min={d.ip + 1} value={r2(d.op)} onChange={(v) => editLottie((q) => void (q.op = v), 'last')} />
        </div>
      </div>
      <div className={ui.section}>
        <h2>{t.allColors}</h2>
        <p className={ui.note}>{t.allColorsHint}</p>
        <Palette colors={colors} onReplace={(from, to, key) => recolorLottie(from, to, null, `all-${key}`)} />
      </div>
      <div className={ui.section}>
        <h2>{t.toSvgTitle}</h2>
        <p className={ui.note}>{t.toSvgHint}</p>
        <Button onClick={openFrame}>{t.toSvg}</Button>
      </div>
    </div>
  );
}
