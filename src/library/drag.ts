/** Kitabxanadan lövhəyə sürüşdürülən element. */
type Insert = (at: { x: number; y: number }) => void;

let pending: Insert | null = null;

export const startDrag = (insert: Insert) => {
  pending = insert;
};

export function takeDrag() {
  const insert = pending;
  pending = null;
  return insert;
}
