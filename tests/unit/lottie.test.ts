import { readFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { buildLottie, loopDuration, toLottiePaths } from '../../src/core/lottie/build';
import { collectColors, replaceColor } from '../../src/core/lottie/colors';
import { layerIssues } from '../../src/core/lottie/issues';
import { addShapes, breaksMatte, duplicateLayer, removeLayer } from '../../src/core/lottie/layers';
import { playable, readLottie } from '../../src/core/lottie/read';
import { layerPosition, mapProp, moveLayer, parentMatrix, setLayerOpacity, shiftLayer, toParentSpace, valueAt } from '../../src/core/lottie/transform';
import type { Keyframe, Lottie, Prop } from '../../src/core/lottie/types';
import { writeDotLottie } from '../../src/core/lottie/write';
import { makePath, makeText } from '../../src/core/node';
import { parsePath } from '../../src/core/path/parse';
import { ellipsePath, rectPath } from '../../src/core/path/shapes';
import { blankDoc, teaGlass } from '../../src/core/sample';
import { loadGlyphs, outlineText } from '../../src/core/text/outline';
import type { Anim, AnimType, PathNode } from '../../src/core/types';

const complex = () => readLottie(readFileSync('design/fixtures/lottie-complex.json'));
const keys = (p: unknown) => (p as Prop).k as Keyframe[];

describe('lottie-complex.json', () => {
  it('valideyni 90° dönmüş və 200% böyümüş qat düz 50 px sağa gedir', () => {
    const d = complex();
    const m = parentMatrix(d.layers, 0, 0);
    const [dx, dy] = toParentSpace(m, 50, 0);
    expect(dx).toBeCloseTo(0);
    expect(dy).toBeCloseTo(-25);
    moveLayer(d.layers[0], dx, dy);
    expect(layerPosition(d.layers[0])).toEqual([80, -25]);
  });
  it('ayrılmış mövqenin bütün açar kadrları sürüşür', () => {
    const d = complex();
    moveLayer(d.layers[1], 10, -5);
    const p = d.layers[1].ks.p as unknown as { x: Prop; y: Prop };
    expect(keys(p.x).map((k) => k.s)).toEqual([[60], [260]]);
    expect(p.y.k).toBe(245);
  });
  it('rənglər: statik, hərəkətli və iç kompozisiya', () => {
    const d = complex();
    expect(collectColors(d.layers, d.assets)).toEqual(['#ff0000', '#00ff00', '#0000ff', '#ff8000']);
    replaceColor(d.layers, d.assets, '#ff8000', '#112233');
    replaceColor(d.layers, d.assets, '#00ff00', '#ffffff');
    expect(collectColors(d.layers, d.assets)).toEqual(['#ff0000', '#ffffff', '#0000ff', '#112233']);
  });
  it('dəstəklənməyən hissələr göstərilir və faylda qalır', () => {
    const d = complex();
    expect(d.layers.map(layerIssues)).toEqual([['expression'], [], [], [], ['effect', 'image']]);
    const back = readLottie(writeDotLottie(d, 'mürəkkəb fayl'));
    expect(back).toEqual(d);
    expect(JSON.stringify(back)).toContain('$bm_rt = 50;');
    expect(back.layers[4].ef).toHaveLength(1);
  });
  it('valideyn silinəndə boş qat qalır', () => {
    const d = complex();
    d.layers[2].ty = 4;
    expect(removeLayer(d, 2)).toBe(true);
    expect(d.layers[2]).toMatchObject({ ty: 3, ind: 3 });
    expect(d.layers).toHaveLength(5);
    removeLayer(d, 0);
    expect(d.layers).toHaveLength(4);
  });
  it('vaxt sürüşəndə açar kadrlar da sürüşür', () => {
    const d = complex();
    shiftLayer(d.layers[1], 15);
    expect(d.layers[1]).toMatchObject({ ip: 15, op: 75, st: 15 });
    expect(keys((d.layers[1].ks.p as unknown as { x: Prop }).x).map((k) => k.t)).toEqual([15, 75]);
    expect(JSON.stringify(d.layers[1].shapes)).toContain('"t":75');
  });
});

describe('transform', () => {
  it('kadrdakı qiymət: yumşalma, saxlama və uclar', () => {
    const p: Prop = { a: 1, k: [{ t: 0, s: [0], o: { x: [0.42], y: [0] }, i: { x: [0.58], y: [1] } }, { t: 10, s: [100], h: 1 }, { t: 20, s: [50] }] };
    expect(valueAt(p, -5)).toBe(0);
    expect(valueAt(p, 5)).toBeCloseTo(50, 1);
    expect(valueAt(p, 2)).toBeLessThan(15);
    expect(valueAt(p, 15)).toBe(100);
    expect(valueAt(p, 99)).toBe(50);
  });
  it('dairəvi parent donmur', () => {
    const d = complex();
    d.layers[2].parent = 1;
    expect(parentMatrix(d.layers, 0, 0)).toHaveLength(6);
  });
  it('şəffaflıq zirvəyə görə miqyaslanır, köhnə `e` sahəsi də dəyişir', () => {
    const d = complex();
    d.layers[0].ks.o = { a: 1, k: [{ t: 0, s: [0], e: [80] }, { t: 5, s: [80] }] };
    setLayerOpacity(d.layers[0], 40);
    expect(keys(d.layers[0].ks.o).map((k) => [k.s, k.e])).toEqual([[[0], [40]], [[40], undefined]]);
    const p: Prop = { k: 5 };
    mapProp(p, (v) => v * 2);
    expect(p.k).toBe(10);
  });
});

describe('oxumaq', () => {
  it('v2 arxivi və içindəki şəkil', () => {
    const d = complex();
    d.assets![1] = { id: 'i1', w: 8, h: 8, u: '/images/', p: 'a.png', e: 0 };
    const zip = zipSync({ 'manifest.json': strToU8('{}'), a: { 'x.json': strToU8(JSON.stringify(d)) }, i: { 'a.png': new Uint8Array([1, 2, 3]) } });
    expect(readLottie(zip).assets![1]).toMatchObject({ p: 'data:image/png;base64,AQID', u: '', e: 1 });
  });
  it('xətalar', () => {
    expect(() => readLottie(strToU8('{'))).toThrow('oxunmadı');
    expect(() => readLottie(strToU8('{"a":1}'))).toThrow('Lottie');
    expect(() => readLottie(strToU8('PK\u0003\u0004zay'))).toThrow('zədəlidir');
    expect(() => readLottie(zipSync({ 'a.txt': strToU8('x') }))).toThrow('tapılmadı');
  });
  it('pleyerə kənar ünvan getmir, orijinal dəyişmir', () => {
    const d: Lottie = { ...complex(), fonts: { list: [{ fName: 'A', fPath: 'https://x.test/a.js', origin: 2 }] } };
    d.assets!.push({ id: 'z', u: 'https://x.test/', p: 'a.png' });
    const before = JSON.stringify(d);
    expect(JSON.stringify(playable(d))).not.toContain('x.test');
    expect(JSON.stringify(d)).toBe(before);
  });
});

describe('SVG-dən Lottie', () => {
  const node = (type: AnimType, extra: Partial<Anim> = {}) =>
    makePath('a', rectPath(0, 0, 10, 10), '#ff0000', { stroke: '#000000', anim: { type, duration: 1, delay: 0, loop: false, ...extra } });
  const layer = (n: PathNode) => buildLottie(blankDoc(100, 100, 'x'), [n]).layers[0];

  it('konturlar: qapalı dairə 4 nöqtədir', () => {
    const [sh, ...rest] = toLottiePaths(parsePath(ellipsePath(0, 0, 10, 10)));
    expect(rest).toHaveLength(0);
    expect((sh.ks as { k: { v: unknown[]; c: boolean } }).k).toMatchObject({ c: true });
    expect((sh.ks as { k: { v: unknown[] } }).k.v).toHaveLength(4);
    expect(toLottiePaths(parsePath('M0 0H5V5ZM9 9L8 8'))).toHaveLength(2);
  });
  it('7 effektin hamısı', () => {
    expect(layer(node('fade')).ks.o!.a).toBe(1);
    expect(keys(layer(node('pop')).ks.s).map((k) => k.t)).toEqual([0, 42, 60]);
    expect(layer(node('pulse')).ks.s!.a).toBe(1);
    expect(keys(layer(node('spin')).ks.r)[1].s).toEqual([360]);
    expect(keys(layer(node('swing')).ks.r)).toHaveLength(4);
    expect((layer(node('bounce')).ks.p as Prop).a).toBe(1);
    const draw = layer(node('draw'));
    expect(draw.shapes).toHaveLength(2);
    expect(draw.shapes![0].it!.map((s) => s.ty)).toEqual(['sh', 'tm', 'st', 'tr']);
    expect(keys(draw.shapes![1].it![1].o).map((k) => k.t)).toEqual([0, 39, 60]);
    expect(keys(layer(node('fade')).ks.o)[0]).toMatchObject({ o: { x: [0.42], y: [0] }, i: { x: [0.58], y: [1] } });
  });
  it('ümumi müddət döngüləri fasiləsiz bağlayır', () => {
    const a = (duration: number, delay = 0, loop = true): Anim => ({ type: 'spin', duration, delay, loop });
    expect(loopDuration([a(2), a(3)])).toBe(6);
    expect(loopDuration([a(2, 0.5)])).toBe(2.5);
    expect(loopDuration([a(1), a(1, 0, false), a(0.5, 2.2, false)])).toBe(3);
    // Fərqli gecikmə: ilk və son kadrın qiyməti eyni olmalıdır.
    const d = buildLottie(blankDoc(9, 9, 'x'), [node('swing', { duration: 2, loop: true }), node('swing', { duration: 2, delay: 0.5, loop: true })]);
    for (const l of d.layers) expect(valueAt(l.ks.r, d.op)).toBeCloseTo(valueAt(l.ks.r, 0), 3);
  });
  it('fon, sıra və qradiyent', () => {
    const { doc, nodes } = teaGlass();
    const d = buildLottie({ ...doc, bg: '#ffffff' }, nodes as PathNode[]);
    expect(d).toMatchObject({ fr: 60, op: 180, w: 480 });
    expect(d.layers[0].nm).toBe('Limon');
    expect(d.layers[d.layers.length - 1]).toMatchObject({ ty: 1, sc: '#ffffff' });
    expect(d.layers.map((l) => l.ind)).toEqual(d.layers.map((_, i) => i + 1));
  });
  it('mətn Inter konturlarına çevrilir', async () => {
    const n = outlineText(makeText('Şəkil ı', { x: 10, y: 50, fontSize: 20 }), await loadGlyphs())!;
    expect(n.kind).toBe('path');
    expect(n.segs.length).toBeGreaterThan(40);
    expect(outlineText(makeText('   '), await loadGlyphs())).toBeNull();
  });
});

describe('qatlar', () => {
  it('fiqurlar bir yeni qat olur', () => {
    const d = complex();
    addShapes(d, blankDoc(300, 300, ''), [makePath('a', rectPath(0, 0, 10, 10), '#ff0000', { opacity: 0.5 }), makePath('b', rectPath(20, 0, 10, 10), '#00ff00')]);
    expect(d.layers).toHaveLength(6);
    expect(d.layers[0]).toMatchObject({ ty: 4, ind: 6, ip: 0, op: 60 });
    expect(d.layers[0].shapes![1].it!.at(-1)!.o).toEqual({ a: 0, k: 50 });
  });
  it('çoxaltma və maska cütü', () => {
    const d = complex();
    duplicateLayer(d, 1);
    expect(d.layers[1]).toMatchObject({ nm: 'Split surəti', ind: 6 });
    d.layers[3].tt = 1;
    expect(breaksMatte(d.layers, 2, 3)).toBe(true);
    expect(breaksMatte(d.layers, 0, 1)).toBe(false);
  });
});
