import { makeText } from '../../core/node';
import { r2 } from '../../core/path/serialize';
import { az } from '../../i18n/az';
import { addNodes } from '../../store/document';
import { get } from '../../store/state';
import type { Tool } from './types';

export const textTool: Tool = {
  cursor: 'text',
  down: ({ x, y }) => ({
    end() {
      const { doc, color } = get();
      const node = makeText(az.names.text, { x, y, fontSize: r2(doc.h * 0.1), fontWeight: '800', fill: color });
      addNodes([node], { tool: 'select', rightTab: 'design' });
    },
  }),
};
