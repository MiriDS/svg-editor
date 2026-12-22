export interface Pointer {
  /** Lövhə koordinatı. */
  x: number;
  y: number;
  clientX: number;
  clientY: number;
  shift: boolean;
  alt: boolean;
  /** Basılan element: tutacaqlar `data-*` atributları ilə tanınır. */
  target: Element;
}

export interface Drag {
  /** Göstərici 3 px-dən çox hərəkət edəndən sonra çağırılır. */
  move?(p: Pointer): void;
  /** `moved`: false, sadə klik olub. */
  end?(p: Pointer, moved: boolean): void;
}

export interface Tool {
  cursor: string;
  down(p: Pointer): Drag | void;
  hover?(p: Pointer): void;
  doubleClick?(p: Pointer): void;
}
