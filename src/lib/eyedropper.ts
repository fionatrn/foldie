/** A CSS colour as #RRGGBB, or null when it is none, see-through or not a plain colour. */
export function cssToHex(css: string | null | undefined): string | null {
  const c = css?.trim().toLowerCase();
  if (!c || c === "none" || c === "transparent") return null;
  let m = c.match(/^#([0-9a-f]{3})$/);
  if (m) return `#${[...m[1]].map((d) => d + d).join("")}`.toUpperCase();
  m = c.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/);
  if (m) return m[2] === "00" ? null : `#${m[1]}`.toUpperCase();
  const rgb = c.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (!rgb) return null;
  if (rgb[4] !== undefined && parseFloat(rgb[4]) === 0) return null;
  return `#${rgb.slice(1, 4).map((n) => Math.round(Number(n)).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** Below this, paint is a shade or a veil over the page rather than a colour of the design. */
const SOLID = 0.9;

const PAINTED = new Set(["rect", "circle", "ellipse", "polygon", "polyline", "path", "text", "tspan", "textPath"]);

const alpha = (v: string | null | undefined) => (v == null || v === "" ? 1 : parseFloat(v));

/** An element's own solid colour: its fill (SVG) or background (HTML), or null when it has none. */
function solidColour(e: Element): string | null {
  const style = getComputedStyle(e);
  let seen = 1;
  for (let a: Element | null = e; a; a = a.parentElement) seen *= alpha(a.getAttribute("opacity") ?? getComputedStyle(a).opacity);
  if (seen < SOLID) return null;
  if (!(e instanceof SVGElement)) return cssToHex(style.backgroundColor);
  // Only shapes and words paint; an <svg> or <g> merely hands its fill down to them.
  if (!PAINTED.has(e.localName)) return null;
  if (alpha(e.getAttribute("fill-opacity") ?? style.fillOpacity) < SOLID) return null;
  return cssToHex(e.getAttribute("fill")) ?? cssToHex(style.fill);
}

/** The colour seen on an element: its own solid fill or background, else the nearest one among its parents. */
export function colourOf(el: Element | null): string | null {
  for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
    const hex = solidColour(e);
    if (hex) return hex;
  }
  return null;
}

/** The colour seen at a point on screen: the topmost solid one there, looking through shades over it. */
export function colourAt(x: number, y: number, target: Element | null): string | null {
  for (const e of document.elementsFromPoint?.(x, y) ?? []) {
    const hex = solidColour(e);
    if (hex) return hex;
  }
  return colourOf(target);
}

type NativeDropper = { open: () => Promise<{ sRGBHex: string }> };

/** The browser's own pipette (Chrome, Edge), which reads any pixel on screen; null where there is none. */
export function nativeDropper(): NativeDropper | null {
  const Ctor = (globalThis as { EyeDropper?: new () => NativeDropper }).EyeDropper;
  return Ctor ? new Ctor() : null;
}
