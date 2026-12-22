import { describe, expect, it } from 'vitest';
import { segsBox } from '../../src/core/path/bbox';
import { apply, multiply, parseTransform, rotate, scale, translate } from '../../src/core/path/matrix';
import { anchors, deletePoint, endOf, insertPoint, moveAnchor, setPointType, twins } from '../../src/core/path/nodes';
import { parsePath } from '../../src/core/path/parse';
import { toPath } from '../../src/core/path/serialize';
import { ellipsePath, polygonPath, rectPath } from '../../src/core/path/shapes';
import { simplifyPoints, smoothCurve } from '../../src/core/path/simplify';
import type { Pt } from '../../src/core/types';

describe('path parser', () => {
  it('nisbi əmrləri mütləqə çevirir', () => {
    expect(parsePath('m10 10 5 0h5v5l-10 0z m1 1h2')).toEqual([
      ['M', 10, 10], ['L', 15, 10], ['L', 20, 10], ['L', 20, 15], ['L', 10, 15], ['Z'], ['M', 11, 11], ['L', 13, 11],
    ]);
  });
  it('S əvvəlki tutacağı güzgüləyir, C olmasa nöqtənin özünü götürür', () => {
    expect(parsePath('M0 0C0 10 10 10 10 0S20-10 20 0')[2]).toEqual(['C', 10, -10, 20, -10, 20, 0]);
    expect(parsePath('M5 5S20 10 20 0')[1]).toEqual(['C', 5, 5, 20, 10, 20, 0]);
  });
  it('T zəncirini kubikə çevirir', () => {
    const [, , t] = parsePath('M0 0Q5 10 10 0T20 0');
    expect(t[0]).toBe('C');
    expect(t[2]).toBeCloseTo(-20 / 3);
    expect(endOf(t)).toEqual([20, 0]);
  });
  it('sıxılmış arc flaqlarını oxuyur', () => {
    const packed = parsePath('M0 0a1 1 0 01.5.5');
    const spaced = parsePath('M0 0a1 1 0 0 1 .5 .5');
    expect(packed).toEqual(spaced);
    expect(endOf(packed[packed.length - 1])).toEqual([0.5, 0.5]);
  });
  it('bitişik onluqları və eksponenti oxuyur', () => {
    expect(parsePath('M1.5.5-1e1-2')).toEqual([['M', 1.5, 0.5], ['L', -10, -2]]);
  });
  it('səhvə qədər olan hissəni saxlayır, M-siz başlayanı atır', () => {
    expect(parsePath('M0 0L5 5L oops')).toEqual([['M', 0, 0], ['L', 5, 5]]);
    expect(parsePath('L5 5')).toEqual([]);
  });
});

describe('path yazılışı', () => {
  it('sıx yazılış eyni konturu verir', () => {
    for (const d of [rectPath(3, 4, 50, 20, 5), ellipsePath(10, 10, 7, 3), 'M0.5 -0.5L-3 2L-3 9C1 2 3 4 5 6ZM1 1L2 2']) {
      const segs = parsePath(d);
      const back = parsePath(toPath(segs, 4, true));
      expect(back.length).toBe(segs.length);
      back.forEach((s, i) => endOf(s).forEach((v, k) => expect(v).toBeCloseTo(endOf(segs[i])[k], 3)));
      expect(toPath(segs, 4, true).length).toBeLessThanOrEqual(toPath(segs, 4).length);
    }
  });
  it('mənfi sıfır yazmır', () => expect(toPath([['M', -0.0001, 0]], 2)).toBe('M0 0'));
});

describe('bbox', () => {
  it('əyrinin ekstremumunu tapır, tutacağı yox', () => {
    const b = segsBox(parsePath('M0 0C0 40 100 40 100 0'));
    expect(b).toMatchObject({ x: 0, y: 0, w: 100 });
    expect(b.h).toBeCloseTo(30);
  });
  it('dairə və çoxbucaqlı', () => {
    const b = segsBox(parsePath(ellipsePath(50, 40, 20, 10)));
    expect([b.x, b.y, b.w, b.h].map((v) => Math.round(v * 100) / 100)).toEqual([30, 30, 40, 20]);
    expect(parsePath(polygonPath({ x: 0, y: 0, w: 10, h: 10 }, 5, true))).toHaveLength(11);
  });
});

describe('matrislər', () => {
  it('vurma ardıcıllığı: sağdakı əvvəl tətbiq olunur', () => {
    const m = multiply(translate(10, 0), scale(2, 2));
    expect(apply(m, 3, 1)).toEqual([16, 2]);
  });
  it('transform siyahısını oxuyur', () => {
    const [x, y] = apply(parseTransform('translate(10 20) rotate(90) scale(2)'), 1, 0);
    expect(x).toBeCloseTo(10);
    expect(y).toBeCloseTo(22);
  });
  it('mərkəz ətrafında döndərir', () => {
    const [x, y] = apply(rotate(Math.PI, 5, 5), 0, 0);
    expect(x).toBeCloseTo(10);
    expect(y).toBeCloseTo(10);
  });
});

describe('düyünlər', () => {
  const circle = parsePath(ellipsePath(0, 0, 10, 10));
  it('qapalı konturun ilk və son nöqtəsi birlikdə hərəkət edir', () => {
    expect(twins(circle, 0)).toEqual([0, 4]);
    expect(anchors(circle)).toHaveLength(4);
    const moved = moveAnchor(circle, 0, 3, 0);
    expect(endOf(moved[0])[0]).toBeCloseTo(3);
    expect(endOf(moved[4])[0]).toBeCloseTo(3);
  });
  it('nöqtə əlavə etmək formanı dəyişmir', () => {
    const r = insertPoint(circle, 7.07, -7.07, 1)!;
    expect(r.segs).toHaveLength(circle.length + 1);
    const a = segsBox(r.segs);
    const b = segsBox(circle);
    expect(a.w).toBeCloseTo(b.w, 6);
    expect(a.h).toBeCloseTo(b.h, 6);
    expect(insertPoint(circle, 500, 500, 1)).toBeNull();
  });
  it('Z-nin çəkdiyi kənara nöqtə əlavə edir', () => {
    const r = insertPoint(parsePath('M0 0H10V10H0Z'), 0, 5, 1)!;
    expect(r.segs).toHaveLength(6);
    expect(endOf(r.segs[4])[0]).toBeCloseTo(0);
  });
  it('nöqtə silir, kontur qapalı qalır', () => {
    const out = deletePoint(circle, 0);
    expect(anchors(out)).toHaveLength(3);
    expect(endOf(out[0])).toEqual(endOf(out[3]));
    expect(deletePoint(parsePath('M0 0L5 5'), 1)).toEqual([]);
  });
  it('künc və hamar', () => {
    const corner = setPointType(circle, 1, 'corner');
    expect(corner[1].slice(3, 5)).toEqual(endOf(circle[1]));
    const smooth = setPointType(parsePath('M0 0L10 10L20 0'), 1, 'smooth');
    expect(smooth.map((s) => s[0])).toEqual(['M', 'C', 'C']);
    expect((smooth[1] as number[])[4]).toBeCloseTo(10);
  });
});

it('karandaş nöqtələri sadələşir', () => {
  const line = Array.from({ length: 50 }, (_, i): Pt => [i, i < 25 ? 0 : i - 25]);
  const pts = simplifyPoints(line, 0.5);
  expect(pts.length).toBeLessThan(5);
  expect(smoothCurve(pts)[0]).toEqual(['M', 0, 0]);
});
