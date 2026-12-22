import { roundTo, toPath, r2 } from '../path/serialize';
import type { AnimType, Doc, Node } from '../types';
import { animStyle, dashArray, gradientPoints, keyframesCss } from './anim';

export interface SvgOptions {
  kind?: 'svg' | 'jsx' | 'native';
  precision?: number;
  minify?: boolean;
  animation?: boolean;
}

type Attrs = Record<string, string | number | undefined>;

export const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const camel = (k: string) => k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/** «çay stəkanı» → «CayStekani»: JS-də işləyən komponent adı. */
export function componentName(name: string): string {
  const ascii = name.normalize('NFD').replace(/ə/g, 'e').replace(/Ə/g, 'E').replace(/ı/g, 'i').replace(/[\u0300-\u036f]/g, '');
  const words = ascii.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  return words.map((w) => w[0].toUpperCase() + w.slice(1)).join('').replace(/^\d/, 'N$&') || 'Icon';
}

export function exportSvg(doc: Doc, all: Node[], options: SvgOptions = {}): string {
  const { kind = 'svg', precision = 2, minify = false } = options;
  const native = kind === 'native';
  const jsx = kind !== 'svg';
  const animation = !!options.animation && !jsx;
  const nodes = all.filter((n) => !n.hidden);
  const nl = minify ? '' : '\n';
  const used = new Set<string>();

  const tag = (t: string) => {
    if (!native) return t;
    const name = t === 'text' ? 'SvgText' : t[0].toUpperCase() + t.slice(1);
    used.add(name);
    return name;
  };
  const attrs = (a: Attrs) =>
    Object.entries(a)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => ` ${jsx ? camel(k) : k}="${escapeXml(String(v))}"`)
      .join('');

  let body = '';
  const line = (depth: number, text: string) => {
    body += (minify ? '' : '  '.repeat(depth + (jsx ? 1 : 0))) + text + nl;
  };

  if (!jsx && doc.title) line(1, `<title>${escapeXml(doc.title)}</title>`);
  if (!jsx && doc.desc) line(1, `<desc>${escapeXml(doc.desc)}</desc>`);
  if (animation) {
    const types = [...new Set(nodes.flatMap((n): AnimType[] => (n.anim ? [n.anim.type] : [])))];
    if (types.length) line(1, `<style>${keyframesCss(types)}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`);
  }

  // Eyni qradiyent bir dəfə yazılır.
  const gradients = new Map<string, string>();
  const defs: string[] = [];
  for (const { gradient: g } of nodes) {
    if (!g) continue;
    const key = JSON.stringify([g.type, g.from, g.to, g.type === 'linear' ? g.angle : 0]);
    if (gradients.has(key)) continue;
    const id = `g${gradients.size + 1}`;
    gradients.set(key, id);
    const t = tag(`${g.type}Gradient`);
    const stop = (offset: number, color: string) => `<${tag('stop')}${attrs({ offset, 'stop-color': color })}/>`;
    defs.push(`<${t}${attrs({ id, ...(g.type === 'linear' ? gradientPoints(g) : {}) })}>${stop(0, g.from)}${stop(1, g.to)}</${t}>`);
  }
  if (defs.length) {
    line(1, `<${tag('defs')}>`);
    defs.forEach((d) => line(2, d));
    line(1, `</${tag('defs')}>`);
  }
  if (doc.bg) line(1, `<${tag('rect')}${attrs({ width: doc.w, height: doc.h, fill: doc.bg })}/>`);

  let open: string | null = null;
  const closeGroup = () => {
    if (open) line(1, `</${tag('g')}>`);
  };
  for (const n of nodes) {
    if (n.group !== open) {
      closeGroup();
      if (n.group) line(1, `<${tag('g')}${minify || native ? '' : attrs({ id: n.group.replace(/\s+/g, '-') })}>`);
      open = n.group;
    }
    const g = n.gradient;
    const stroked = n.stroke !== 'none' && n.strokeWidth > 0;
    const style = animation && n.anim ? Object.entries(animStyle(n.anim)).map(([k, v]) => `${k}:${v}`).join(';') : undefined;
    const common: Attrs = {
      fill: g ? `url(#${gradients.get(JSON.stringify([g.type, g.from, g.to, g.type === 'linear' ? g.angle : 0]))})` : n.fill,
      'fill-rule': n.fillRule === 'evenodd' ? 'evenodd' : undefined,
      ...(stroked && {
        stroke: n.stroke,
        'stroke-width': roundTo(n.strokeWidth, Math.max(2, precision)),
        'stroke-linecap': n.cap === 'butt' ? undefined : n.cap,
        'stroke-linejoin': n.join === 'miter' ? undefined : n.join,
        'stroke-dasharray': dashArray(n)?.join(' '),
      }),
      opacity: n.opacity < 1 ? r2(n.opacity) : undefined,
      style,
    };
    const depth = n.group ? 2 : 1;
    if (n.kind === 'path') {
      const pathLength = animation && n.anim?.type === 'draw' ? 1 : undefined;
      line(depth, `<${tag('path')}${attrs({ d: toPath(n.segs, precision, minify), ...common, pathLength })}/>`);
    } else {
      const round = (v: number) => roundTo(v, precision);
      const rotation = round(n.rotation) ? ` rotate(${round(n.rotation)})` : '';
      const content = jsx ? `{${JSON.stringify(n.text)}}` : escapeXml(n.text);
      const font = { 'font-family': n.fontFamily, 'font-size': roundTo(n.fontSize, Math.max(1, precision)), 'font-weight': n.fontWeight };
      line(
        depth,
        `<${tag('g')}${attrs({ transform: `translate(${round(n.x)} ${round(n.y)})${rotation}` })}><${tag('text')}${attrs({ ...font, ...common })}>${content}</${tag('text')}></${tag('g')}>`,
      );
    }
  }
  closeGroup();

  const viewBox = `viewBox="0 0 ${doc.w} ${doc.h}"`;
  if (!jsx)
    return `<svg xmlns="http://www.w3.org/2000/svg" ${viewBox} width="${doc.w}" height="${doc.h}"${doc.title ? ' role="img"' : ''}>${nl}${body}</svg>`;

  const names = [...used].map((t) => (t === 'SvgText' ? 'Text as SvgText' : t));
  const head = native ? `import Svg${names.length ? `, { ${names.join(', ')} }` : ''} from 'react-native-svg';\n\n` : '';
  const root = native ? 'Svg' : 'svg';
  return `${head}export const ${componentName(doc.name)} = (props) => (\n  <${root}${native ? '' : ' xmlns="http://www.w3.org/2000/svg"'} ${viewBox} width={${doc.w}} height={${doc.h}} {...props}>\n${body}${minify ? '\n' : ''}  </${root}>\n);\n`;
}

export const toDataUri = (svg: string) => 'data:image/svg+xml,' + encodeURIComponent(svg);

export const byteLength = (s: string) => new TextEncoder().encode(s).length;

/** 1 KB = 1000 bayt, onluq ayırıcı vergüldür. */
export const formatBytes = (n: number) =>
  n < 1000 ? `${n} B` : `${(n / 1000).toFixed(n < 10_000 ? 2 : 1).replace('.', ',')} KB`;
