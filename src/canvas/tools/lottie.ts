import { moveLayer, parentMatrix, rotateLayer, scaleLayer, toParentSpace } from '../../core/lottie/transform';
import type { Layer } from '../../core/lottie/types';
import { boxCenter } from '../../core/node';
import { commitSince, takeSnapshot } from '../../store/history';
import { selectLayer } from '../../store/selection';
import { get, set } from '../../store/state';
import { dataOf } from '../hit';
import { currentFrame, hitLayer } from '../player';
import type { Pointer, Tool } from './types';

/** Lottie rejimində seçim aləti: qatı orijinal JSON üzərində sürüşdürür, böyüdür, döndərir. */
export const lottieSelectTool: Tool = {
  cursor: 'default',
  down(p) {
    const s = get();
    if (!s.lottie) return;
    if (s.playing) {
      const layer = hitLayer(p);
      set({ playing: false });
      return selectLayer(layer);
    }
    const handle = dataOf(p, 'handle');
    const onBox = !!dataOf(p, 'box');
    let index = s.layer;
    if (!handle && !onBox) {
      index = hitLayer(p);
      selectLayer(index);
    }
    if (index === null) return;
    const layer = index;
    const before = takeSnapshot();
    const [cx, cy] = s.layerBox ? boxCenter(s.layerBox) : [p.x, p.y];
    const parents = parentMatrix(s.lottie.layers, layer, currentFrame());

    const edit = (l: Layer, q: Pointer) => {
      if (handle === 'rotate') {
        let a = ((Math.atan2(q.y - cy, q.x - cx) - Math.atan2(p.y - cy, p.x - cx)) * 180) / Math.PI;
        if (q.shift) a = Math.round(a / 15) * 15;
        // Güzgülənmiş valideyndə dönmə istiqaməti tərsinədir.
        rotateLayer(l, parents[0] * parents[3] - parents[1] * parents[2] < 0 ? -a : a);
      } else if (handle) {
        const start = Math.hypot(p.x - cx, p.y - cy) || 1;
        scaleLayer(l, Math.max(0.02, Math.hypot(q.x - cx, q.y - cy) / start));
      } else {
        let dx = q.x - p.x;
        let dy = q.y - p.y;
        if (q.shift) {
          if (Math.abs(dx) > Math.abs(dy)) dy = 0;
          else dx = 0;
        }
        moveLayer(l, ...toParentSpace(parents, dx, dy));
      }
    };
    return {
      move(q) {
        const source = before.lottie!;
        // Yalnız dəyişən qat köçürülür: böyük faylda da sürüşdürmə yüngül qalır.
        const next = structuredClone(source.layers[layer]);
        edit(next, q);
        set({ lottie: { ...source, layers: source.layers.map((l, i) => (i === layer ? next : l)) } });
      },
      end(q, moved) {
        if (moved) return commitSince(before);
        if (onBox) {
          const under = hitLayer(q);
          if (under !== null && under !== layer) selectLayer(under);
        }
      },
    };
  },
};
