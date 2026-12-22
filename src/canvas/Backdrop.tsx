import { useShallow } from 'zustand/react/shallow';
import { toScreen, useEditor } from '../store/state';

const MIN_CELL = 11;

/** Torun addımı: 1, 2, 5, 10… sırasından ekranda ən azı 11 px olan. */
function gridStep(zoom: number): number {
  let step = 1;
  while (step * zoom < MIN_CELL) {
    if (step * 2 * zoom >= MIN_CELL) return step * 2;
    if (step * 5 * zoom >= MIN_CELL) return step * 5;
    step *= 10;
  }
  return step;
}

function* ticks(from: number, to: number, step: number) {
  for (let v = Math.max(0, Math.ceil(from / step)) * step; v <= to; v += step) yield v;
}

/** Tor, lövhənin vərəqi və kənar ölçüləri. */
export function Backdrop() {
  const s = useEditor(useShallow(({ zoom, panX, panY, viewW, viewH, grid, doc }) => ({ zoom, panX, panY, viewW, viewH, grid, doc })));
  const { zoom, doc } = s;
  const step = gridStep(zoom);
  const minor = step * zoom;
  const major = minor * 5;
  const [x, y] = toScreen(s, 0, 0);
  const w = doc.w * zoom;
  const h = doc.h * zoom;
  const cell = (id: string, size: number, opacity: number) => (
    <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform={`translate(${x} ${y})`}>
      <path d={`M0 .5H${size}M.5 0V${size}`} fill="none" stroke="#fff" strokeOpacity={opacity} />
    </pattern>
  );
  return (
    <g pointerEvents="none">
      <defs>
        {cell('grid-minor', minor, 0.035)}
        {cell('grid-major', major, 0.09)}
        <pattern id="checker" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#fff" />
          <path d="M0 0H8V16H16V8H0Z" fill="#E4E4E7" />
        </pattern>
      </defs>
      {s.grid && (
        <>
          <rect width="100%" height="100%" fill="url(#grid-minor)" />
          <rect width="100%" height="100%" fill="url(#grid-major)" />
        </>
      )}
      <g fontSize="10" fill="#fff" fillOpacity=".6" aria-hidden="true">
        {[...ticks(s.panX, Math.min(doc.w, s.panX + s.viewW / zoom), step * 5)].map((v) => (
          <text key={`x${v}`} x={x + v * zoom} y={y - 8} textAnchor="middle">
            {v}
          </text>
        ))}
        {[...ticks(Math.max(s.panY, step), Math.min(doc.h, s.panY + s.viewH / zoom), step * 5)].map((v) => (
          <text key={`y${v}`} x={x - 8} y={y + v * zoom + 3.5} textAnchor="end">
            {v}
          </text>
        ))}
      </g>
      <rect x={x} y={y + 5} width={w} height={h} fillOpacity=".3" />
      <rect x={x} y={y} width={w} height={h} fill={doc.bg ?? 'url(#checker)'} />
    </g>
  );
}
