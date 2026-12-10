/**
 * The one line width foldie draws with (issue 6): sketches, icons, net edges,
 * sliders, step markers and card outlines all use it, so the page reads as one
 * hand. Mirrors `--line` in globals.css. 2.4 px because CSS borders snap to whole
 * device pixels: at 125 % zoom that is exactly 3, so borders match the SVG strokes.
 * SVG strokes that scale with their drawing set `vectorEffect="non-scaling-stroke"`.
 */
export const LINE = 2.4;

/** The finest a line may get on a small drawing, in px. */
export const LINE_MIN = 1;

/**
 * Line width for a net drawn small inside a size container (`container-type: inline-size`),
 * like a template card. A line of fixed width looks heavier the smaller the drawing,
 * so here it shrinks with the container, and a little more for a larger net
 * (`extent`, its longer side in mm), whose pages come out smaller still.
 * It never gets wider than LINE nor finer than LINE_MIN.
 */
export function smallLine(extent: number) {
  const detail = Math.min(1, 180 / extent);
  return `clamp(${LINE_MIN}px, ${(0.95 * detail).toFixed(3)}cqw, ${LINE}px)`;
}

/**
 * The stroke icons are drawn with, in screen pixels, whatever size they are shown
 * at: a touch finer than LINE, so small glyphs do not turn heavy.
 */
export const ICON_LINE = 2.1;

/** The strokeWidth (in viewBox units) that shows as ICON_LINE px for an icon of `px` drawn on a `viewBox` grid. */
export const iconStroke = (px: number, viewBox: number) => (ICON_LINE * viewBox) / px;
