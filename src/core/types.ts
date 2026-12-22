export type Seg =
  | ['M', number, number]
  | ['L', number, number]
  | ['C', number, number, number, number, number, number]
  | ['Z'];

export type Pt = [number, number];
export type Matrix = [number, number, number, number, number, number];

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type AnimType = 'draw' | 'fade' | 'pop' | 'pulse' | 'spin' | 'swing' | 'bounce';

export interface Anim {
  type: AnimType;
  duration: number;
  delay: number;
  loop: boolean;
}

export interface Gradient {
  type: 'linear' | 'radial';
  from: string;
  to: string;
  angle: number;
}

export type Cap = 'butt' | 'round' | 'square';
export type Join = 'miter' | 'round' | 'bevel';
export type Dash = 0 | 1 | 3;

export interface BaseNode {
  id: string;
  name: string;
  group: string | null;
  fill: string;
  gradient: Gradient | null;
  stroke: string;
  strokeWidth: number;
  cap: Cap;
  join: Join;
  dash: Dash;
  opacity: number;
  fillRule: 'nonzero' | 'evenodd';
  hidden: boolean;
  locked: boolean;
  anim: Anim | null;
}

export interface PathNode extends BaseNode {
  kind: 'path';
  segs: Seg[];
}

export interface TextNode extends BaseNode {
  kind: 'text';
  text: string;
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  rotation: number;
}

export type Node = PathNode | TextNode;

export interface Doc {
  w: number;
  h: number;
  /** Lövhənin fon rəngi, null: şəffaf. */
  bg: string | null;
  name: string;
  title: string;
  desc: string;
  /** Açılan faylın baytla ölçüsü, 0: fayldan açılmayıb. */
  originalSize: number;
  /** Lottie açılanda faylın kadr sürəti: «Sürət» sürgüsü ona nisbətən hesablanır. */
  baseFps?: number;
}
