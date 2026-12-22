import { useEffect, useMemo, useRef, useState } from 'react';
import { loadPlayer } from '../canvas/player';
import { playable } from '../core/lottie/read';
import type { Lottie } from '../core/lottie/types';
import { byteLength, exportSvg, formatBytes, toDataUri } from '../core/svg/export';
import { az } from '../i18n/az';
import { renameDoc } from '../store/document';
import { isLottieFormat, prefersReducedMotion, say, set, useEditor, type ExportFormat } from '../store/state';
import { copyText } from '../ui/clipboard';
import { Button, Check, cx, IconButton, Range, Segmented } from '../ui/controls';
import { Toast } from '../ui/Toast';
import ui from '../ui/ui.module.css';
import css from './Export.module.css';
import { download, extension, pictureSvg, produce, type Output, type OutputOptions } from './output';

const t = az.export;
const SVG_FORMATS: ExportFormat[] = ['svg', 'png', 'jsx', 'native', 'uri', 'json', 'lottie'];
const LOTTIE_FORMATS: ExportFormat[] = ['lottie', 'json', 'svg', 'png'];

function LottiePreview({ data }: { data: Lottie }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    let stop = () => {};
    let live = true;
    loadPlayer().then(
      (lottie) => {
        if (!live) return;
        const still = prefersReducedMotion();
        try {
          const item = lottie.loadAnimation({ container: el, renderer: 'svg', loop: true, autoplay: !still, animationData: playable(data) });
          stop = () => item.destroy();
          if (still) item.addEventListener('DOMLoaded', () => item.goToAndStop(item.totalFrames * 0.6, true));
        } catch {
          say(az.toast.playerFailed);
        }
      },
      () => say(az.toast.moduleFailed),
    );
    return () => {
      live = false;
      stop();
      el.replaceChildren();
    };
  }, [data]);
  return <div ref={ref} className={css.player} role="img" aria-label={t.preview} />;
}

function ExportContent() {
  const nodes = useEditor((s) => s.nodes);
  const doc = useEditor((s) => s.doc);
  const lottie = useEditor((s) => s.lottie);
  const format = useEditor((s) => s.format);
  const [precision, setPrecision] = useState(2);
  const [minify, setMinify] = useState(true);
  const [animation, setAnimation] = useState(true);
  const [scale, setScale] = useState(2);
  const [output, setOutput] = useState<Output | null>(null);
  const [picture, setPicture] = useState('');
  const [done, setDone] = useState<'download' | 'copy' | null>(null);

  const options = useMemo<OutputOptions>(() => ({ format, precision, minify, animation, scale }), [format, precision, minify, animation, scale]);
  const asLottie = isLottieFormat(format);
  const animated = animation && (format === 'svg' || format === 'uri');

  useEffect(() => {
    let live = true;
    const snapshot = { nodes, doc, lottie };
    const failed = () => live && say(az.toast.moduleFailed);
    if (format !== 'png') produce(snapshot, options).then((o) => live && setOutput(o), failed);
    if (!asLottie) pictureSvg(snapshot, { precision, animation: animated }).then((s) => live && setPicture(toDataUri(s)), failed);
    return () => {
      live = false;
    };
  }, [nodes, doc, lottie, format, options, asLottie, precision, animated]);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), 1800);
    return () => clearTimeout(timer);
  }, [done]);

  const before = useMemo(
    () => doc.originalSize || byteLength(exportSvg(doc, nodes, { precision: 6, animation: true })),
    [doc, nodes],
  );
  const size = output ? (output.bytes?.length ?? byteLength(output.text!)) : null;
  const percent = size === null ? 0 : Math.round((1 - size / before) * 100);
  let note = '';
  if (format === 'png') note = doc.bg || lottie ? t.pixelsBg : t.pixels;
  else if (format === 'svg' && !lottie && percent > 0) note = t.saved(formatBytes(before), percent);
  const hasText = !lottie && nodes.some((n) => n.kind === 'text' && !n.hidden);

  const run = () =>
    download({ nodes, doc, lottie }, options).then(
      () => setDone('download'),
      () => say(format === 'png' ? az.toast.pngFailed : az.toast.moduleFailed),
    );
  const copy = async () => {
    if (!output?.text) return;
    if (await copyText(output.text)) setDone('copy');
    else say(az.toast.copyBlocked);
  };

  return (
    <div className={css.layout}>
      <div className={css.preview}>
        {asLottie ? output?.lottie && <LottiePreview data={output.lottie} /> : picture && <img src={picture} alt={t.preview} />}
      </div>
      <div className={css.settings}>
        <div className={ui.between}>
          <h2 className={css.title}>{t.title}</h2>
          <IconButton icon="close" label={t.close} hint="Esc" onClick={() => set({ exporting: false })} />
        </div>
        <div className={css.formats} role="group" aria-label={t.format}>
          {(lottie ? LOTTIE_FORMATS : SVG_FORMATS).map((f) => (
            <Button key={f} primary={f === format} aria-pressed={f === format} onClick={() => (setOutput(null), set({ format: f }))}>
              {lottie && f === 'svg' ? t.frameSvg : lottie && f === 'png' ? t.framePng : t.formats[f]}
            </Button>
          ))}
        </div>
        <div className={ui.row}>
          <input className={cx(ui.input, css.tall)} aria-label={az.header.fileName} value={doc.name} onChange={(e) => renameDoc(e.target.value)} />
          <span>{extension(format)}</span>
        </div>
        {format === 'png' && (
          <Segmented label={t.scale} value={scale} onChange={setScale} options={[1, 2, 4, 8].map((value) => ({ value, label: `${value}×` }))} />
        )}
        {format !== 'png' && !lottie && (
          <div>
            <Range label={t.precision} labelWidth={84} min={0} max={4} value={precision} text={precision ? `0,${'0'.repeat(precision - 1)}1` : '1'} onChange={setPrecision} />
            {!asLottie && <Check label={t.minify} checked={minify} onChange={setMinify} />}
            {(asLottie || format === 'svg' || format === 'uri') && <Check label={t.animation} checked={animation} onChange={setAnimation} />}
          </div>
        )}
        {lottie && !asLottie && <p className={ui.note}>{t.frameNote}</p>}
        {hasText && (asLottie || format === 'png') && <p className={ui.note}>{t.textNote}</p>}
        <div className={css.size}>
          <strong className="num">
            {format === 'png' ? `${Math.round(doc.w * scale)}×${Math.round(doc.h * scale)}` : size === null ? '…' : formatBytes(size)}
          </strong>
          <span className={ui.note}>{note}</span>
        </div>
        <div className={css.actions}>
          <Button primary className={css.tall} icon={done === 'download' ? 'check' : 'download'} onClick={run}>
            {done === 'download' ? t.downloading : t.download}
          </Button>
          <Button className={css.tall} icon={done === 'copy' ? 'check' : 'copy'} disabled={format === 'png' || format === 'lottie' || !output} onClick={copy}>
            {done === 'copy' ? t.copied : t.copy}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ExportDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const close = () => set({ exporting: false });
  return (
    <dialog
      ref={ref}
      className={cx(css.dialog, ui.scroll)}
      aria-label={t.title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onPointerDown={(e) => e.target === e.currentTarget && close()}
    >
      <ExportContent />
      <Toast />
    </dialog>
  );
}
