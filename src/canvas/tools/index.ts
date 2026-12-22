import type { IconName } from '../../ui/Icon';
import type { State, ToolId } from '../../store/state';
import { eyedropperTool } from './eyedropper';
import { lottieSelectTool } from './lottie';
import { nodeTool } from './node';
import { penTool } from './pen';
import { pencilTool } from './pencil';
import { selectTool } from './select';
import { ellipseTool, lineTool, polygonTool, rectTool, starTool } from './shapes';
import { textTool } from './text';
import type { Tool } from './types';
import { handTool, zoomTool } from './view';

interface ToolInfo {
  id: ToolId;
  key: string;
  icon: IconName;
  /** Alət panelində qarşısında ayırıcı xətt. */
  separated?: boolean;
  svgOnly?: boolean;
  tool: Tool;
}

export const TOOLS: ToolInfo[] = [
  { id: 'select', key: 'V', icon: 'select', tool: selectTool },
  { id: 'node', key: 'A', icon: 'node', tool: nodeTool, svgOnly: true },
  { id: 'pen', key: 'P', icon: 'pen', tool: penTool, separated: true },
  { id: 'pencil', key: 'B', icon: 'pencil', tool: pencilTool },
  { id: 'rect', key: 'R', icon: 'rect', tool: rectTool, separated: true },
  { id: 'ellipse', key: 'O', icon: 'ellipse', tool: ellipseTool },
  { id: 'polygon', key: 'G', icon: 'polygon', tool: polygonTool },
  { id: 'star', key: 'S', icon: 'star', tool: starTool },
  { id: 'line', key: 'L', icon: 'line', tool: lineTool },
  { id: 'text', key: 'T', icon: 'text', tool: textTool, separated: true, svgOnly: true },
  { id: 'eyedropper', key: 'I', icon: 'eyedropper', tool: eyedropperTool, svgOnly: true },
  { id: 'hand', key: 'H', icon: 'hand', tool: handTool, separated: true },
  { id: 'zoom', key: 'Z', icon: 'zoom', tool: zoomTool },
];

export function activeTool(s: Pick<State, 'tool' | 'lottie'>): Tool {
  if (s.lottie && s.tool === 'select') return lottieSelectTool;
  return TOOLS.find((t) => t.id === s.tool)!.tool;
}

export { handTool };
