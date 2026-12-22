import { expect, it } from 'vitest';
import { combine, simplifySegs } from '../../src/core/boolean';
import { makePath } from '../../src/core/node';
import { segsBox } from '../../src/core/path/bbox';
import { parsePath } from '../../src/core/path/parse';
import { rectPath } from '../../src/core/path/shapes';

const a = makePath('a', rectPath(0, 0, 20, 20), '#ff0000');
const b = makePath('b', rectPath(10, 0, 20, 20), '#ff0000');

it('fiqurları birləşdirir', async () => {
  expect(segsBox(await combine([a, b], 'unite'))).toEqual({ x: 0, y: 0, w: 30, h: 20 });
  expect(segsBox(await combine([a, b], 'subtract'))).toEqual({ x: 0, y: 0, w: 10, h: 20 });
  expect(segsBox(await combine([a, b], 'intersect'))).toEqual({ x: 10, y: 0, w: 10, h: 20 });
  expect((await combine([a, b], 'exclude')).filter((s) => s[0] === 'M')).toHaveLength(2);
  const far = makePath('c', rectPath(100, 0, 5, 5), '#ff0000');
  expect(await combine([a, far], 'intersect')).toEqual([]);
});

it('konturu sadələşdirir', async () => {
  const wave = parsePath('M' + Array.from({ length: 60 }, (_, i) => `${i} ${Math.sin(i / 10) * 10}`).join(' '));
  const out = (await simplifySegs(wave))!;
  expect(out.length).toBeLessThan(wave.length / 3);
  expect(segsBox(out).w).toBeCloseTo(59, 0);
});
