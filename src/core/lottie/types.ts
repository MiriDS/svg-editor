/** Redaktorun toxunduğu sahələr tiplənib, faylın qalan hissəsi olduğu kimi saxlanır. */
export type Value = number | number[];

export interface Ease {
  x: Value;
  y: Value;
}

export interface Keyframe {
  t: number;
  s?: Value;
  e?: Value;
  h?: number;
  i?: Ease;
  o?: Ease;
}

export interface Prop {
  a?: number;
  k: Value | Keyframe[];
}

/** Ayrılmış mövqe: X və Y müstəqil hərəkət edir. */
export interface SplitPosition {
  s: true;
  x: Prop;
  y: Prop;
  z?: Prop;
}

export interface Transform {
  p?: Prop | SplitPosition;
  a?: Prop;
  s?: Prop;
  r?: Prop;
  rz?: Prop;
  o?: Prop;
  sk?: Prop;
  sa?: Prop;
}

export interface Shape {
  ty: string;
  nm?: string;
  it?: Shape[];
  c?: unknown;
  o?: unknown;
  g?: { p: number; k: Prop };
  [key: string]: unknown;
}

export interface Layer {
  ty: number;
  nm?: string;
  ind?: number;
  parent?: number;
  hd?: boolean;
  ks: Transform;
  ip: number;
  op: number;
  st?: number;
  sr?: number;
  tt?: number;
  td?: number;
  ddd?: number;
  shapes?: Shape[];
  refId?: string;
  sc?: string;
  ef?: unknown[];
  masksProperties?: unknown[];
  t?: { d?: { k?: { s?: { fc?: number[]; sc?: number[] } }[] } };
  [key: string]: unknown;
}

export interface Asset {
  id: string;
  layers?: Layer[];
  p?: string;
  u?: string;
  e?: number;
  [key: string]: unknown;
}

export interface Lottie {
  v?: string;
  nm?: string;
  fr: number;
  ip: number;
  op: number;
  w: number;
  h: number;
  layers: Layer[];
  assets?: Asset[];
  [key: string]: unknown;
}
