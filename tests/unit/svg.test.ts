import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nodeBox, nodesBox, transformNode, gatherGroups, makePath } from '../../src/core/node';
import { scale } from '../../src/core/path/matrix';
import { pomegranate } from '../../src/core/sample';
import { parseColor } from '../../src/core/svg/color';
import { componentName, exportSvg, formatBytes } from '../../src/core/svg/export';
import { importSvg } from '../../src/core/svg/import';
import type { PathNode, TextNode } from '../../src/core/types';

const svg = (body: string, attrs = 'viewBox="0 0 100 100"') => `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`;

describe('import.svg nümunəsi', () => {
  const r = importSvg(readFileSync('design/fixtures/import.svg', 'utf8'));
  const [rect, path, square, circle, text] = r.nodes as [PathNode, PathNode, PathNode, PathNode, TextNode];
  it('klass, qradiyent, use, mətn və ölçü', () => {
    expect(r).toMatchObject({ w: 200, h: 100, unsupported: 1, title: 'T' });
    expect(r.nodes).toHaveLength(5);
    expect(rect.fill).toBe('#00aaff');
    expect(path).toMatchObject({ fill: 'none', stroke: '#ff0000', strokeWidth: 3 });
    expect(rect.group).toBe(path.group);
    expect(square.gradient).toEqual({ type: 'linear', from: '#ffff00', to: '#008000', angle: 90 });
    expect(circle).toMatchObject({ fill: '#0000ff', opacity: 0.5 });
    expect(text.text).toBe('Salam & dünya');
  });
  it('viewBox sürüşməsi tətbiq olunur', () => {
    expect(nodeBox(square)).toEqual({ x: 90, y: 10, w: 50, h: 50 });
    const b = nodeBox(circle);
    expect(b.x).toBeCloseTo(160);
    expect(b.y).toBeCloseTo(20);
  });
});

describe('SVG import', () => {
  it('irsiyyət, inline stil və currentColor', () => {
    const { nodes } = importSvg(svg('<g fill="red" color="#123456" opacity=".5"><path d="M0 0h9"/><path d="M0 0h9" style="fill:currentColor;opacity:.5"/></g>'));
    expect(nodes[0]).toMatchObject({ fill: '#ff0000', opacity: 0.5 });
    expect(nodes[1]).toMatchObject({ fill: '#123456', opacity: 0.25 });
  });
  it('CSS üstünlüyü: id > klass > teq > atribut', () => {
    const { nodes } = importSvg(svg('<style>#a{fill:#111111}.b{fill:#222222}path{fill:#333333}</style><path id="a" class="b" d="M0 0h9"/><path class="b" d="M0 0h9"/><path fill="red" d="M0 0h9"/>'));
    expect(nodes.map((n) => n.fill)).toEqual(['#111111', '#222222', '#333333']);
  });
  it('symbol viewBox-u use ölçüsünə sığır', () => {
    const { nodes } = importSvg(svg('<symbol id="s" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol><use href="#s" x="5" y="5" width="50" height="50"/>'));
    expect(nodeBox(nodes[0])).toEqual({ x: 5, y: 5, w: 50, h: 50 });
  });
  it('fərqli fill-opacity və stroke-opacity iki fiqura ayrılır', () => {
    const { nodes } = importSvg(svg('<rect width="9" height="9" fill="red" stroke="blue" fill-opacity=".2"/>'));
    expect(nodes.map((n) => [n.fill, n.stroke, n.opacity])).toEqual([['#ff0000', 'none', 0.2], ['none', '#0000ff', 1]]);
  });
  it('faizlə verilən ölçü', () => {
    expect(nodeBox(importSvg(svg('<rect width="100%" height="50%"/>')).nodes[0])).toEqual({ x: 0, y: 0, w: 100, h: 50 });
  });
  it('dəstəklənməyənləri sayır', () => {
    const r = importSvg(svg('<clipPath id="c"><rect width="5" height="5"/></clipPath><rect clip-path="url(#c)" width="9" height="9"/><image/><foreignObject/>'));
    expect(r.unsupported).toBe(4);
    expect(r.nodes).toHaveLength(1);
  });
  it('dairəvi use donmur', () => {
    const r = importSvg(svg('<g id="a"><use href="#b"/><rect width="1" height="1"/></g><g id="b"><use href="#a"/></g>'));
    expect(r.nodes.length).toBeLessThan(5);
  });
  it('skript, on* və xarici link modelə düşmür', () => {
    const r = importSvg(svg('<script>alert(1)</script><a href="javascript:alert(1)"><rect onclick="alert(1)" width="5" height="5" fill="red"/></a><use href="https://x.test/a.svg#b"/>'));
    const out = JSON.stringify(r) + exportSvg({ w: 1, h: 1, bg: null, name: '', title: '', desc: '', originalSize: 0 }, r.nodes);
    expect(out).not.toMatch(/alert|onclick|x\.test|javascript/);
    expect(r.nodes).toHaveLength(1);
  });
  it('SVG olmayanı rədd edir', () => {
    expect(() => importSvg('salam')).toThrow('SVG deyil');
    expect(() => importSvg(svg(''))).toThrow('tapılmadı');
  });
});

describe('SVG export', () => {
  const { doc, nodes } = pomegranate();
  it.each([false, true])('gediş-dönüş görünüşü saxlayır (sıx: %s)', (minify) => {
    const back = importSvg(exportSvg(doc, nodes, { minify, precision: 2, animation: true }));
    expect(back.nodes).toHaveLength(nodes.length);
    expect(back.title).toBe('Nar');
    back.nodes.forEach((n, i) => {
      const src = nodes[i];
      expect(n).toMatchObject({ fill: src.fill, stroke: src.stroke, opacity: src.opacity, anim: src.anim, dash: 0 });
      const [a, b] = [nodeBox(n), nodeBox(src)];
      for (const k of ['x', 'y', 'w', 'h'] as const) expect(Math.abs(a[k] - b[k])).toBeLessThan(0.05);
    });
  });
  it('qradiyent bucağı, qırıqlıq, uc və künc saxlanır', () => {
    for (const angle of [0, 33, 127, 260, 359])
      for (const dash of [1, 3] as const) {
        const n = makePath('a', 'M0 0H50V20H0Z', '#ff0000', { gradient: { type: 'linear', from: '#ff0000', to: '#0000ff', angle }, stroke: '#000000', strokeWidth: 3, dash, cap: 'square', join: 'bevel', fillRule: 'evenodd' });
        const [back] = importSvg(exportSvg(doc, [n], { precision: 0 })).nodes;
        expect(back).toMatchObject({ gradient: n.gradient, dash, cap: 'square', join: 'bevel', fillRule: 'evenodd' });
      }
  });
  it('dəqiqlik rəngə toxunmur, CSS qaydaları yazılır', () => {
    const out = exportSvg(doc, nodes, { precision: 0, animation: true });
    expect(out).toContain('#1f7a54');
    expect(out).toContain('@keyframes dy-pop');
    expect(out).toContain('transform-box:fill-box');
    expect(out).toContain('prefers-reduced-motion');
    expect(exportSvg(doc, nodes)).not.toContain('@keyframes');
  });
  it('React və React Native', () => {
    expect(exportSvg(doc, nodes, { kind: 'jsx' })).toMatch(/export const Nar = \(props\)[\s\S]+strokeWidth="8"/);
    const native = exportSvg({ ...doc, bg: '#ffffff' }, nodes, { kind: 'native' });
    expect(native).toMatch(/import Svg, \{ Rect, Path, G \} from 'react-native-svg'/);
    expect(componentName('çay stəkanı 2')).toBe('CayStekani2');
  });
  it('mətn xüsusi işarələrlə', () => {
    const src = importSvg(svg('<text x="10" y="20" font-size="12">a &lt; "b" &amp; c</text>')).nodes;
    const back = importSvg(exportSvg(doc, src)).nodes[0] as TextNode;
    expect(back).toMatchObject({ text: 'a < "b" & c', x: 10, y: 20, fontSize: 12 });
  });
  it('ölçü yazılışı', () => expect([formatBytes(900), formatBytes(4210), formatBytes(12345)]).toEqual(['900 B', '4,21 KB', '12,3 KB']));
});

it('rənglər', () => {
  expect(parseColor('#0AF')).toEqual(['#00aaff', 1]);
  expect(parseColor('rgb(100% 0 0 / 50%)')).toEqual(['#ff0000', 0.5]);
  expect(parseColor('green')).toEqual(['#008000', 1]);
});

it('mətn güzgülənəndə yerini saxlayır, qruplar yan-yana qalır', () => {
  const [t] = importSvg(svg('<text x="10" y="20">abc</text>')).nodes;
  const b = nodeBox(t);
  const flipped = nodesBox([transformNode(t, scale(-1, 1, b.x + b.w / 2, 0))])!;
  expect(flipped.x).toBeCloseTo(b.x);
  const g = (name: string, group: string | null) => makePath(name, 'M0 0L1 1', 'none', { group });
  expect(gatherGroups([g('a', 'x'), g('b', null), g('c', 'x')]).map((n) => n.name)).toEqual(['b', 'a', 'c']);
});
