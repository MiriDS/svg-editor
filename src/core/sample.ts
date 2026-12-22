import { makePath } from './node';
import { multiply, rotate, transformSegs, translate } from './path/matrix';
import { r2 } from './path/serialize';
import { ellipsePath, rectPath } from './path/shapes';
import type { Anim, AnimType, Doc, Node } from './types';

const anim = (type: AnimType, duration: number, delay: number, loop = false): Anim => ({ type, duration, delay, loop });

export const blankDoc = (w: number, h: number, name: string): Doc => ({ w, h, bg: null, name, title: '', desc: '', originalSize: 0 });

/** «SVG nümunəsi»: nar. */
export function pomegranate(): { doc: Doc; nodes: Node[] } {
  const seeds = [[178, 262, -20], [206, 236, 10], [240, 226, 0], [272, 240, 18], [196, 296, -8], [228, 276, 6], [262, 284, -12], [224, 316, 14]];
  const branch = { group: 'Budaq' };
  return {
    doc: { ...blankDoc(480, 480, 'nar'), title: 'Nar' },
    nodes: [
      makePath('Fon', rectPath(0, 0, 480, 480, 56), '#ffc02e'),
      makePath('Kölgə', ellipsePath(240, 424, 132, 14), '#e09a12'),
      makePath('Tac', 'M200 142L184 66L217 98L240 52L263 98L296 66L280 142Z', '#8e1230', { stroke: '#8e1230', strokeWidth: 8, anim: anim('pop', 0.6, 0.2) }),
      makePath('Gövdə', 'M240 118C334 118 402 184 402 270C402 354 330 420 240 420C150 420 78 354 78 270C78 184 146 118 240 118Z', '#d8283f'),
      makePath('Yan kölgə', 'M286 126C356 144 402 200 402 270C402 354 330 420 240 420C228 420 216 419 205 417C294 398 350 336 350 256C350 204 326 158 286 126Z', '#a81832'),
      makePath('Parıltı', 'M112 246C116 206 138 178 170 162', 'none', { stroke: '#ff8c8c', strokeWidth: 11 }),
      makePath('Kəsik', 'M146 276C154 216 204 190 254 196C306 204 322 248 304 296C288 338 244 354 204 344C166 334 142 312 146 276Z', '#ffe6d2', { anim: anim('fade', 0.5, 0.5) }),
      ...seeds.map(([x, y, angle], i) => {
        const n = makePath(`Dənə ${i + 1}`, 'M0 -17C11 -7 13 1 13 5C13 13 7 17 0 17C-7 17 -13 13 -13 5C-13 1 -11 -7 0 -17Z', i % 3 ? '#e8344e' : '#b81437', {
          group: 'Dənələr',
          anim: anim('pop', 0.5, r2(0.7 + i * 0.1)),
        });
        return { ...n, segs: transformSegs(n.segs, multiply(translate(x, y), rotate((angle * Math.PI) / 180))) };
      }),
      makePath('Yarpaq', 'M288 116C300 62 352 38 412 52C404 104 350 138 288 116Z', '#1f7a54', { ...branch, anim: anim('swing', 2.4, 0, true) }),
      makePath('Damar', 'M296 110C326 96 356 78 388 64', 'none', { ...branch, stroke: '#0f5136', strokeWidth: 5, anim: anim('draw', 0.8, 0.3) }),
    ],
  };
}

/** «Lottie nümunəsi»: armudu stəkanda çay. */
export function teaGlass(): { doc: Doc; nodes: Node[] } {
  const steam = (i: number, d: string, delay: number) =>
    makePath(`Buxar ${i}`, d, 'none', { stroke: '#fff3e2', strokeWidth: 11, anim: anim('draw', 1.6, delay) });
  return {
    doc: blankDoc(480, 480, 'çay'),
    nodes: [
      makePath('Fon', rectPath(0, 0, 480, 480, 56), '#17566b'),
      makePath('Halqa', ellipsePath(240, 262, 182, 182), '#1f6d86', { anim: anim('pulse', 3, 0, true) }),
      steam(1, 'M200 132C184 108 216 92 200 62', 0.5),
      steam(2, 'M240 124C222 96 258 76 240 40', 0.7),
      steam(3, 'M280 132C264 108 296 92 280 62', 0.9),
      makePath('Nəlbəki', ellipsePath(240, 408, 142, 24), '#ffc02e', { anim: anim('pop', 0.7, 0) }),
      makePath('Nəlbəki içi', ellipsePath(240, 402, 92, 12), '#e09a12', { anim: anim('pop', 0.7, 0.1) }),
      makePath('Stəkan', 'M172 160H308C306 206 276 226 276 262C276 304 312 316 308 360C306 388 280 402 240 402C200 402 174 388 172 360C168 316 204 304 204 262C204 226 174 206 172 160Z', '#d9f0f4', { anim: anim('fade', 0.5, 0.2) }),
      makePath('Çay', 'M182 190H298C290 220 264 232 264 262C264 308 298 322 296 358C294 378 272 390 240 390C208 390 186 378 184 358C182 322 216 308 216 262C216 232 190 220 182 190Z', '#b8391b', { anim: anim('fade', 0.8, 0.4) }),
      makePath('Parıltı', 'M204 352C200 334 208 322 218 308', 'none', { stroke: '#f08a5d', strokeWidth: 8, anim: anim('draw', 0.8, 0.9) }),
      makePath('Limon', ellipsePath(296, 172, 34, 34), '#ffd84d', { stroke: '#f2a900', strokeWidth: 7, anim: anim('swing', 3, 0, true) }),
    ],
  };
}
