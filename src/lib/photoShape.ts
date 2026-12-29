// The shape of each photo: how many times as wide as it is tall, by its data: URL. Read off the
// picture itself, so designs saved before anyone asked for it have it too.

const shapes = new Map<string, number>();
const listeners = new Set<() => void>();

/** Keeps the shape of `src`, for one whose size is known. */
export function notePhotoShape(src: string, shape: number) {
  if (!(shape > 0) || !Number.isFinite(shape) || shapes.get(src) === shape) return;
  shapes.set(src, shape);
  listeners.forEach((tell) => tell());
}

/** The shape of `src`, once it is known. */
export const photoShape = (src: string | undefined) => (src ? shapes.get(src) : undefined);

/** Reads the shape of `src` off the picture, unless it is known. */
export function readPhotoShape(src: string) {
  if (shapes.has(src)) return;
  const img = new Image();
  img.onload = () => notePhotoShape(src, img.naturalWidth / img.naturalHeight);
  img.src = src;
}

/** Calls `tell` whenever a shape gets known, until the function it gives back is called. */
export function onPhotoShapes(tell: () => void) {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}
