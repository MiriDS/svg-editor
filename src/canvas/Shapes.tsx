import { memo } from 'react';
import { toPath } from '../core/path/serialize';
import { animStyle, dashArray, gradientPoints } from '../core/svg/anim';
import type { Node } from '../core/types';
import { useEditor } from '../store/state';

const camel = (style: Record<string, string>) =>
  Object.fromEntries(Object.entries(style).map(([k, v]) => [k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase()), v]));

/** Bir fiqur. `memo` sayəsində sürüşdürəndə yalnız dəyişən fiqurlar yenidən çəkilir. */
const Shape = memo(function Shape({ node: n, playing }: { node: Node; playing: boolean }) {
  if (n.hidden) return null;
  const g = n.gradient;
  const id = `gradient-${n.id}`;
  const anim = playing ? n.anim : null;
  const stroked = n.stroke !== 'none' && n.strokeWidth > 0;
  const common = {
    'data-id': n.id,
    fill: g ? `url(#${id})` : n.fill,
    ...(stroked && {
      stroke: n.stroke,
      strokeWidth: n.strokeWidth,
      strokeLinecap: n.cap,
      strokeLinejoin: n.join,
      strokeDasharray: dashArray(n)?.join(' '),
    }),
    opacity: n.opacity,
    pointerEvents: n.locked ? 'none' : undefined,
    style: anim ? camel(animStyle(anim)) : undefined,
  };
  const Gradient = g?.type === 'linear' ? 'linearGradient' : 'radialGradient';
  return (
    <>
      {g && (
        <Gradient id={id} {...(g.type === 'linear' && gradientPoints(g))}>
          <stop offset="0" stopColor={g.from} />
          <stop offset="1" stopColor={g.to} />
        </Gradient>
      )}
      {n.kind === 'path' ? (
        <path {...common} d={toPath(n.segs, 3)} fillRule={n.fillRule} pathLength={anim?.type === 'draw' ? 1 : undefined} />
      ) : (
        <g transform={`translate(${n.x} ${n.y}) rotate(${n.rotation})`}>
          <text {...common} fontFamily={n.fontFamily} fontSize={n.fontSize} fontWeight={n.fontWeight}>
            {n.text}
          </text>
        </g>
      )}
    </>
  );
});

export function Shapes() {
  const nodes = useEditor((s) => s.nodes);
  const playing = useEditor((s) => s.playing && !s.lottie);
  return nodes.map((n) => <Shape key={n.id} node={n} playing={playing} />);
}
