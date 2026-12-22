import { useEffect, useState } from 'react';
import { az } from '../i18n/az';
import { openBlank, openFile, openLottieSample, openSvg, openSvgSample } from '../store/files';
import { set, useEditor } from '../store/state';
import { Button, cx, OPEN_TYPES } from '../ui/controls';
import ui from '../ui/ui.module.css';
import css from './Start.module.css';

const t = az.start;

const SIZES = [
  { name: t.sizes.icon, w: 24, h: 24 },
  { name: t.sizes.logo, w: 512, h: 512 },
  { name: t.sizes.social, w: 1080, h: 1080 },
  { name: t.sizes.banner, w: 1200, h: 630 },
];

const back = () => set({ view: 'editor' });

export function Start() {
  const canReturn = useEditor((s) => s.nodes.length > 0 || !!s.lottie || s.past.length > 0);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (!canReturn) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && back();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [canReturn]);

  const open = async (file?: File) => {
    if (!file) return;
    setError('');
    setError((await openFile(file)) ?? '');
  };
  const paste = () => {
    try {
      openSvg(code, az.untitled);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <main className={cx(css.start, ui.scroll)} aria-label={t.label}>
      <div className={css.grid}>
        <label
          className={cx(css.drop, over && css.over)}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Element)) setOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void open(e.dataTransfer.files[0]);
          }}
        >
          <svg viewBox="0 0 560 220" role="img" aria-label={t.curve}>
            <path d="M60 170L150 40M500 50L400 190" stroke="#85858C" strokeWidth="1.5" />
            <path className={css.curve} d="M60 170C150 40 400 190 500 50" pathLength="1" strokeDasharray="1" />
            <g fill="#fff" stroke="var(--accent)" strokeWidth="3">
              <path d="M50 160h20v20H50zM490 40h20v20h-20z" />
              <circle cx="150" cy="40" r="9" />
              <circle cx="400" cy="190" r="9" />
            </g>
          </svg>
          <h1>{t.title}</h1>
          <span className={cx(ui.button, ui.primary, css.pick)}>{t.pick}</span>
          <span className={css.formats}>{t.formats}</span>
          <input
            className="hidden"
            type="file"
            aria-label={t.pick}
            accept={OPEN_TYPES}
            onChange={(e) => {
              void open(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        <div className={css.side}>
          {canReturn && (
            <Button className={css.back} onClick={back}>
              {t.back}
            </Button>
          )}
          <section>
            <h2>{t.blank}</h2>
            <ul className={css.sizes}>
              {SIZES.map(({ name, w, h }) => (
                <li key={name}>
                  <button type="button" onClick={() => openBlank(w, h)}>
                    <span className={css.shape}>
                      <span style={{ width: 26 * Math.min(1, w / h), height: 26 * Math.min(1, h / w) }} />
                    </span>
                    {name}
                    <span className="num">
                      {w} × {h}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className={css.paste}>
            <h2>{t.paste}</h2>
            <textarea
              aria-label={t.pasteLabel}
              placeholder="<svg …>"
              spellCheck={false}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setError('');
              }}
            />
            <div className={ui.swatches} style={{ gap: 10 }}>
              <Button primary disabled={!code.trim()} onClick={paste}>
                {t.openCode}
              </Button>
              <Button onClick={openSvgSample}>{t.svgSample}</Button>
              <Button onClick={openLottieSample}>{t.lottieSample}</Button>
            </div>
            <p className={css.error} role="alert">
              {error}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
