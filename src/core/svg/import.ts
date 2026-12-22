import { az } from '../../i18n/az';
import { DEFAULT_COLOR, freeGroupName, makePath, makeText } from '../node';
import { apply, meanScale, multiply, parseNumbers, parseTransform, scale, transformSegs, translate } from '../path/matrix';
import { parsePath } from '../path/parse';
import { r2, roundTo } from '../path/serialize';
import { ellipsePath, rectPath } from '../path/shapes';
import { measureText } from '../text/measure';
import type { BaseNode, Cap, Dash, Gradient, Join, Matrix, Node } from '../types';
import { parseAnim } from './anim';
import { parseColor } from './color';

export interface ImportResult {
  nodes: Node[];
  w: number;
  h: number;
  /** Redaktə olunmayan və itən elementlərin sayı. */
  unsupported: number;
  title: string;
  desc: string;
}

type Style = Record<string, string>;

const INHERITED = [
  'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'fill-rule', 'color',
  'font-size', 'font-family', 'font-weight', 'fill-opacity', 'stroke-opacity', 'visibility', 'text-anchor',
];
const OWN = ['opacity', 'display'];
const IGNORED = /^(defs|symbol|title|desc|metadata|style|script|marker|linearGradient|radialGradient|namedview)$/;
const UNSUPPORTED = /^(mask|clipPath|filter|pattern|image|foreignObject)$/;
const CONTAINER = /^(svg|g|a|switch|symbol)$/;
const MAX_NODES = 20_000;

const parseCss = (text: string): Style =>
  Object.fromEntries(
    text.split(';').flatMap((p) => {
      const i = p.indexOf(':');
      return i < 1 ? [] : [[p.slice(0, i).trim().toLowerCase(), p.slice(i + 1).replace('!important', '').trim()]];
    }),
  );

const specificity = (selector: string) =>
  (selector.match(/#[\w-]+/g)?.length ?? 0) * 100 + (selector.match(/[.[:][\w-]+/g)?.length ?? 0) * 10 + (selector.match(/(^|[\s>+~])[a-z]/gi)?.length ?? 0);

/** `<style>` qaydaları, tətbiq ardıcıllığı ilə. @media və @keyframes nəzərə alınmır. */
function parseRules(root: Element): [string, Style][] {
  const rules: [string, Style][] = [];
  for (const el of root.querySelectorAll('style')) {
    const text = (el.textContent ?? '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@[^{;]+\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, '');
    for (const [, selectors, body] of text.matchAll(/([^{}]+)\{([^}]*)\}/g))
      for (const s of selectors.split(',')) if (s.trim()) rules.push([s.trim(), parseCss(body)]);
  }
  return rules.sort((a, b) => specificity(a[0]) - specificity(b[0]));
}

function parseRoot(text: string): Element {
  // DOMParser sənədi təsirsizdir: skriptlər işləmir, resurslar yüklənmir.
  let doc = new DOMParser().parseFromString(text.trim(), 'image/svg+xml');
  let root: Element | null = doc.documentElement;
  if (doc.querySelector('parsererror') || root.localName !== 'svg') {
    doc = new DOMParser().parseFromString(text, 'text/html');
    root = doc.querySelector('svg');
  }
  if (!root) throw new Error(az.errors.notSvg);
  return root;
}

export function importSvg(text: string): ImportResult {
  const root = parseRoot(text);
  const viewBox = parseNumbers(root.getAttribute('viewBox'));
  const hasBox = viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0;
  const size = (key: string, fallback: number) => {
    const v = root.getAttribute(key) ?? '';
    return parseFloat(v) > 0 && !v.includes('%') ? parseFloat(v) : fallback;
  };
  const w = hasBox ? viewBox[2] : size('width', 300);
  const h = hasBox ? viewBox[3] : size('height', 150);

  /** Uzunluq atributu; faiz lövhəyə nisbətən hesablanır. */
  const len = (e: Element, key: string, fallback = 0) => {
    const v = e.getAttribute(key);
    const n = parseFloat(v ?? '');
    if (isNaN(n)) return fallback;
    if (!v!.trim().endsWith('%')) return n;
    return (n / 100) * (/^(y|cy|ry|height|y1|y2)$/.test(key) ? h : w);
  };

  const ids = new Map<string, Element>();
  for (const e of root.querySelectorAll('[id]')) if (!ids.has(e.id)) ids.set(e.id, e);
  const linked = (e: Element) => {
    const href = e.getAttribute('href') ?? e.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ?? '';
    return href.startsWith('#') ? ids.get(href.slice(1)) : undefined;
  };

  const rules = parseRules(root);
  const nodes: Node[] = [];
  let unsupported = 0;

  const readGradient = (id: string): Gradient | null => {
    const e = ids.get(id);
    if (!e || !/^(linear|radial)Gradient$/.test(e.localName)) return null;
    // Rənglər və koordinatlar href zənciri ilə başqa qradiyentdən gələ bilər.
    const chain = [e];
    for (let next = linked(e); next && !chain.includes(next); next = linked(next)) chain.push(next);
    const stops = chain.map((x) => [...x.querySelectorAll('stop')]).find((s) => s.length);
    if (!stops) return null;
    const attr = (key: string) => chain.map((x) => x.getAttribute(key)).find((v) => v != null) ?? null;
    const color = (s: Element) => parseColor(parseCss(s.getAttribute('style') ?? '')['stop-color'] ?? s.getAttribute('stop-color') ?? '#000')[0];
    const coord = (key: string, fallback: number) => {
      const v = attr(key);
      return v == null ? fallback : parseFloat(v) / (v.includes('%') ? 100 : 1);
    };
    const m = parseTransform(attr('gradientTransform'));
    const a = apply(m, coord('x1', 0), coord('y1', 0));
    const b = apply(m, coord('x2', 1), coord('y2', 0));
    return {
      type: e.localName === 'linearGradient' ? 'linear' : 'radial',
      from: color(stops[0]),
      to: color(stops[stops.length - 1]),
      angle: (Math.round((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI) + 360) % 360,
    };
  };

  interface Paint {
    color: string;
    alpha: number;
    gradient: Gradient | null;
  }
  const paint = (value: string | undefined, fallback: string, style: Style): Paint => {
    const none: Paint = { color: 'none', alpha: 1, gradient: null };
    let v = value ?? fallback;
    if (!v || v === 'none' || v === 'transparent') return none;
    const url = /url\(\s*["']?#([^"')]+)["']?\s*\)\s*(.*)/.exec(v);
    if (url) {
      const gradient = readGradient(url[1]);
      if (gradient) return { color: gradient.from, alpha: 1, gradient };
      if (!url[2] || url[2] === 'none') return none;
      v = url[2];
    }
    if (/^currentcolor$/i.test(v)) v = style.color ?? DEFAULT_COLOR;
    const [color, alpha] = parseColor(v);
    return alpha === 0 ? none : { color, alpha, gradient: null };
  };

  const computeStyle = (e: Element, parent: Style): Style => {
    const style: Style = { ...parent };
    for (const k of OWN) delete style[k];
    for (const k of [...INHERITED, ...OWN]) {
      const v = e.getAttribute(k);
      if (v != null) style[k] = v.trim();
    }
    for (const [selector, css] of rules) {
      try {
        if (e.matches(selector)) Object.assign(style, css);
      } catch {
        // Brauzerin tanımadığı selektor.
      }
    }
    const inline = parseCss(e.getAttribute('style') ?? '');
    // Çəkilmə effektinin öz `stroke-dasharray`-i xəttin qırıqlığı deyil.
    if (parseAnim(inline.animation)?.type === 'draw') delete inline['stroke-dasharray'];
    Object.assign(style, inline);
    if (!inline.animation) delete style.animation;
    for (const k of INHERITED) if (style[k] === 'inherit') style[k] = parent[k];
    return style;
  };

  /** Daxili viewport: `symbol` və iç-içə `svg` üçün viewBox-u verilən ölçüyə sığdırır. */
  const viewport = (m: Matrix, target: Element, sized: Element): Matrix => {
    const box = parseNumbers(target.getAttribute('viewBox'));
    if (box.length !== 4 || !(box[2] > 0) || !(box[3] > 0)) return m;
    const vw = len(sized, 'width', len(target, 'width', w));
    const vh = len(sized, 'height', len(target, 'height', h));
    const k = Math.min(vw / box[2], vh / box[3]);
    return multiply(m, multiply(translate((vw - box[2] * k) / 2, (vh - box[3] * k) / 2), multiply(scale(k, k), translate(-box[0], -box[1]))));
  };

  const shapeOf = (e: Element): [d: string, name: string] | null => {
    const at = (key: string, fallback = 0) => len(e, key, fallback);
    switch (e.localName) {
      case 'path':
        return [e.getAttribute('d') ?? '', az.names.path];
      case 'rect': {
        if (!(at('width') > 0) || !(at('height') > 0)) return null;
        const rx = at('rx', at('ry'));
        return [rectPath(at('x'), at('y'), at('width'), at('height'), rx, at('ry', rx)), az.names.rect];
      }
      case 'circle':
        return at('r') > 0 ? [ellipsePath(at('cx'), at('cy'), at('r'), at('r')), az.names.circle] : null;
      case 'ellipse':
        return at('rx') > 0 && at('ry') > 0 ? [ellipsePath(at('cx'), at('cy'), at('rx'), at('ry')), az.names.ellipse] : null;
      case 'line':
        return [`M${at('x1')} ${at('y1')}L${at('x2')} ${at('y2')}`, az.names.line];
      case 'polygon':
      case 'polyline':
        return ['M' + parseNumbers(e.getAttribute('points')).join(' ') + (e.localName === 'polygon' ? 'Z' : ''), az.names.polygon];
      default:
        return null;
    }
  };

  const push = (n: Node) => {
    if (nodes.length >= MAX_NODES) throw new Error(az.errors.tooComplex);
    nodes.push(n);
  };

  interface Context {
    m: Matrix;
    style: Style;
    opacity: number;
    group: string | null;
    /** Açılmış `use` hədəfləri: dairəvi istinadın qarşısını alır. */
    uses: Element[];
  }

  const walk = (e: Element, ctx: Context, direct: boolean) => {
    const tag = e.localName;
    if (IGNORED.test(tag) && !direct) return;
    if (UNSUPPORTED.test(tag)) {
      unsupported++;
      return;
    }
    const style = computeStyle(e, ctx.style);
    if (style.display === 'none') return;
    if (['mask', 'clip-path', 'filter'].some((k) => (style[k] ?? e.getAttribute(k) ?? 'none') !== 'none')) unsupported++;
    for (const k of ['mask', 'clip-path', 'filter']) delete style[k];
    const own = parseFloat(style.opacity ?? '1');
    const opacity = ctx.opacity * (isNaN(own) ? 1 : style.opacity?.endsWith('%') ? own / 100 : own);
    let m = multiply(ctx.m, parseTransform(e.getAttribute('transform')));

    if (CONTAINER.test(tag)) {
      let { group } = ctx;
      if (tag === 'g' && !group && e.children.length > 1) {
        const taken = nodes.some((n) => n.group === e.id);
        group = e.id && !taken ? e.id : freeGroupName(e.id || az.names.group, nodes);
      }
      if (tag === 'svg' && e !== root) m = viewport(multiply(m, translate(len(e, 'x'), len(e, 'y'))), e, e);
      for (const c of e.children) walk(c, { ...ctx, m, style, opacity, group }, false);
      return;
    }
    if (tag === 'use') {
      const target = linked(e);
      if (!target || target.contains(e) || ctx.uses.includes(target)) return;
      m = multiply(m, translate(len(e, 'x'), len(e, 'y')));
      if (target.localName === 'symbol') m = viewport(m, target, e);
      walk(target, { ...ctx, m, style, opacity, uses: [...ctx.uses, target] }, true);
      return;
    }

    const k = meanScale(m);
    const fill = paint(style.fill, '#000', style);
    const stroke = paint(style.stroke, 'none', style);
    const alpha = (key: string) => {
      const v = parseFloat(style[key] ?? '1');
      return isNaN(v) ? 1 : Math.max(0, Math.min(1, style[key]?.endsWith('%') ? v / 100 : v));
    };
    const fillAlpha = fill.alpha * alpha('fill-opacity');
    const strokeAlpha = stroke.alpha * alpha('stroke-opacity');
    const strokeWidth = parseFloat(style['stroke-width'] ?? '1');
    const width = isNaN(strokeWidth) ? 1 : strokeWidth;
    const hasFill = fill.color !== 'none' && fillAlpha > 0;
    const hasStroke = stroke.color !== 'none' && strokeAlpha > 0 && width > 0;
    const dashes = parseNumbers(style['stroke-dasharray'] ?? '');
    const dash: Dash = !dashes.some((v) => v > 0) ? 0 : dashes[0] <= width * 0.1 ? 1 : 3;
    const common: Partial<BaseNode> = {
      group: ctx.group,
      fill: hasFill ? fill.color : 'none',
      gradient: hasFill ? fill.gradient : null,
      stroke: hasStroke ? stroke.color : 'none',
      strokeWidth: roundTo(width * k, 4),
      cap: (['round', 'square'].includes(style['stroke-linecap']) ? style['stroke-linecap'] : 'butt') as Cap,
      join: (['round', 'bevel'].includes(style['stroke-linejoin']) ? style['stroke-linejoin'] : 'miter') as Join,
      dash,
      fillRule: style['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero',
      hidden: style.visibility === 'hidden' || style.visibility === 'collapse',
      anim: parseAnim(style.animation),
      opacity: roundTo(Math.max(0, Math.min(1, opacity * (hasFill ? fillAlpha : hasStroke ? strokeAlpha : 1))), 4),
    };

    let make: (extra: Partial<BaseNode>) => Node;
    if (tag === 'text') {
      const content = (e.textContent ?? '').trim().replace(/\s+/g, ' ');
      if (!content) return;
      const span = e.querySelector('tspan');
      const fontSize = parseFloat(style['font-size'] ?? '16') || 16;
      const weight = style['font-weight'] ?? '400';
      const text = {
        text: content,
        fontSize: fontSize * k,
        fontFamily: style['font-family'] ?? 'Arial, sans-serif',
        fontWeight: weight === 'bold' ? '800' : /^\d+$/.test(weight) ? weight : '400',
        rotation: (Math.atan2(m[1], m[0]) * 180) / Math.PI,
      };
      const anchor = style['text-anchor'] === 'middle' ? 0.5 : style['text-anchor'] === 'end' ? 1 : 0;
      const shift = anchor ? (measureText(text) / k) * anchor : 0;
      const [x, y] = apply(m, len(e, 'x', span ? len(span, 'x') : 0) - shift, len(e, 'y', span ? len(span, 'y') : 0));
      make = (extra) => makeText(content, { ...common, ...text, x, y, ...extra });
    } else {
      const shape = shapeOf(e);
      if (!shape) return;
      const segs = parsePath(shape[0]);
      if (segs.length < 2) return;
      const moved = transformSegs(segs, m);
      make = (extra) => ({ ...makePath(e.id || shape[1], '', 'none', common), segs: moved, ...extra });
    }

    if (hasFill && hasStroke && Math.abs(fillAlpha - strokeAlpha) > 0.001) {
      // Modeldə bir şəffaflıq var: fərqli olanda dolğu və kontur iki fiqura ayrılır.
      const group = ctx.group ?? freeGroupName(e.id || az.names.shape, nodes);
      push(make({ group, stroke: 'none' }));
      push(make({ group, fill: 'none', gradient: null, opacity: roundTo(Math.min(1, opacity * strokeAlpha), 4) }));
    } else push(make({}));
  };

  const m = hasBox ? translate(-viewBox[0], -viewBox[1]) : translate(0, 0);
  walk(root, { m, style: {}, opacity: 1, group: null, uses: [] }, true);
  if (!nodes.length) throw new Error(az.errors.noShapes);
  const meta = (tag: string) => [...root.children].find((c) => c.localName === tag)?.textContent?.trim() ?? '';
  return { nodes, w: r2(w), h: r2(h), unsupported, title: meta('title'), desc: meta('desc') };
}
