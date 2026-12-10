/**
 * The one line width foldie draws with (issue 6): sketches, icons, net edges,
 * sliders, step markers and card outlines all use it, so the page reads as one
 * hand. Mirrors `--line` in globals.css. 2.4 px because CSS borders snap to whole
 * device pixels: at 125 % zoom that is exactly 3, so borders match the SVG strokes.
 * SVG strokes that scale with their drawing set `vectorEffect="non-scaling-stroke"`.
 */
export const LINE = 2.4;

/**
 * The stroke icons are drawn with, in screen pixels, whatever size they are shown
 * at: a touch finer than LINE, so small glyphs do not turn heavy.
 */
export const ICON_LINE = 2.1;

/** The strokeWidth (in viewBox units) that shows as ICON_LINE px for an icon of `px` drawn on a `viewBox` grid. */
export const iconStroke = (px: number, viewBox: number) => (ICON_LINE * viewBox) / px;
