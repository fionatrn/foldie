import { fontOf, inkOn, isSeeThrough, patternColours, PHOTO_COVER, shapeLine, type FaceDesign, type FaceElement, type LabelElement, type PhotoPlace, type ShapeElement, type StickerElement, type TextElement } from "@/lib/design";
import { labelText, layersAround, isUncut, photoBox, textBox } from "@/lib/elements";
import { labelOf } from "@/lib/labels";
import { artFrame, type Face, type Vec2 } from "@/lib/net";
import { markColour, pagePattern, type Mark } from "@/lib/patterns";
import { shapeOf } from "@/lib/shapes";
import { lineOf, paperParts, pathsOf, pipedParts, solidParts, stickerLine, stretchPath } from "@/lib/stickers";

/** A page's pattern, about its middle. */
function Pattern({ face, design }: { face: Face; design: FaceDesign }) {
  const colours = patternColours(design).map((c) => c.css);
  return pagePattern(design.pattern, face, design.patternTurn).map((m, i) => <PatternMark key={i} mark={m} d={m.d} colours={colours} width={m.line} />);
}

/** One mark of a pattern along `d`, in one of the page's `colours`, its line `width` wide where it has one. */
export function PatternMark({ mark, d, colours, width }: { mark: Mark; d: string; colours: string[]; width?: number }) {
  const color = markColour(mark, colours);
  return (
    <path
      data-pattern
      d={d}
      fill={mark.filled === false ? "none" : color}
      stroke={width ? color : undefined}
      strokeWidth={width}
      strokeLinecap={width && mark.filled !== false ? "round" : undefined}
      opacity={mark.opacity}
    />
  );
}

/** One text block, centred on its own (x, y) in the face's upright frame. */
function TextArt({ el, color }: { el: TextElement; color: string }) {
  const lines = el.text.split("\n");
  // Left and right set the lines against the box's edges; the box stays centred on (x, y).
  const half = textBox(el).w / 2;
  const edge = el.align === "left" ? -half : el.align === "right" ? half : 0;
  return (
    <text
      transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
      textAnchor={el.align === "left" ? "start" : el.align === "right" ? "end" : "middle"}
      fontSize={el.size}
      fontWeight={el.bold ? 700 : undefined}
      fontStyle={el.italic ? "italic" : undefined}
      textDecoration={el.underline ? "underline" : undefined}
      fill={el.color ?? color}
      style={{ fontFamily: fontOf(el).family }}
    >
      {lines.map((l, i) => (
        <tspan key={i} x={edge} dy={i === 0 ? `${0.35 - (lines.length - 1) * 0.6}em` : "1.2em"}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

/**
 * One sticker, its box centred on its own (x, y) in the face's upright frame. Stretched by moving
 * its points, never by scaling the drawing, so its line is one width all round.
 */
/** One sticker; `solidOnly`, only its paper and solid parts (the folded view draws its lines apart, over the picture). */
export function StickerArt({ el, color, solidOnly }: { el: Pick<StickerElement, "sticker" | "x" | "y" | "w" | "h" | "rotate" | "color" | "flipX" | "flipY">; color: string; solidOnly?: boolean }) {
  return (
    <g
      data-sticker={el.sticker}
      transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
      fill="none"
      stroke={el.color ?? color}
      strokeWidth={lineOf(el)}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {pathsOf(el).map((d, i) =>
        // A paper part is filled white and a solid part in the ink, in the drawing's order.
        paperParts(el.sticker).includes(i) || solidParts(el.sticker).includes(i) ? (
          <path
            key={i}
            d={stretchPath(d, el.w, el.h)}
            fill={paperParts(el.sticker).includes(i) ? "#FFFFFF" : (el.color ?? color)}
            fillRule="evenodd"
            stroke="none"
          />
        ) : (
          !solidOnly && <path key={i} d={stretchPath(d, el.w, el.h)} stroke={pipedParts(el.sticker).includes(i) ? "#FFFFFF" : undefined} />
        ),
      )}
    </g>
  );
}

/**
 * One text sticker: its outline, drawn for its own width and height so the line is one width all
 * round, and its words set to fit inside, in the same ink.
 */
export function LabelArt({ el, color, lines = true }: { el: LabelElement; color: string; lines?: boolean }) {
  const ink = el.color ?? color;
  return (
    <g>
      {lines && <path
        data-label={el.label}
        d={labelOf(el.label).path(el.w, el.h)}
        transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
        fill="none"
        stroke={ink}
        strokeWidth={stickerLine(el.w, el.h)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />}
      {el.text.trim() && <TextArt el={labelText(el)} color={ink} />}
    </g>
  );
}

/**
 * One shape, drawn for its own width and height about its (x, y), so its outline is the width it
 * was given all round however it is sized; its fill under its outline. Drawn with the rest of the
 * page's art everywhere, the 3D view too, so shapes lie on one another as they do on the page.
 */
export function ShapeArt({
  el,
  color,
}: {
  el: Pick<ShapeElement, "shape" | "x" | "y" | "w" | "h" | "rotate" | "color" | "filled" | "fill" | "outline" | "line" | "radius">;
  color: string;
}) {
  const width = shapeLine(el);
  if (!el.filled && !width) return null;
  return (
    <path
      data-shape={el.shape}
      d={shapeOf(el.shape).path(el.w, el.h, el.radius)}
      transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
      fill={el.filled ? (el.fill ?? color) : "none"}
      stroke={width ? (el.color ?? color) : undefined}
      strokeWidth={width || undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** A photo in its box, `size` across, turned and mirrored as it is `at`: whole, or the part it is cropped to. */
export function PhotoArt({ src, at, size: { w, h } }: { src: string; at: Omit<PhotoPlace, "scale">; size: { w: number; h: number } }) {
  const placed = `translate(${at.x} ${at.y}) rotate(${at.rotate})${at.flipX || at.flipY ? ` scale(${at.flipX ? -1 : 1} ${at.flipY ? -1 : 1})` : ""}`;
  const box = { x: -w / 2, y: -h / 2, width: w, height: h };
  const { crop } = at;
  if (!crop) return <image href={src} transform={placed} {...box} preserveAspectRatio={isUncut(at) ? "none" : "xMidYMid slice"} />;
  // The whole picture behind a window as large as the box.
  const [pw, ph] = [w / crop.w, h / crop.h];
  return (
    <g transform={placed}>
      <svg {...box} viewBox={`${-w / 2} ${-h / 2} ${w} ${h}`} preserveAspectRatio="none" overflow="hidden">
        <image href={src} x={-w / 2 - crop.x * pw} y={-h / 2 - crop.y * ph} width={pw} height={ph} preserveAspectRatio="none" />
      </svg>
    </g>
  );
}

/** The ink that reads on a page: white over a photo that hides it, else the one that suits its colour. */
export const pageInk = (design: FaceDesign) => (design.image && !isSeeThrough(design.image) ? "#FFFFFF" : inkOn(design.fill));

/** A sticker's or label's line on a face: its path, ink and width (mm), where it sits, and which sticker or label it is. */
export type InkLine = { d: string; color: string; width: number; x: number; y: number; rotate: number; name: string };

/**
 * The lines of one sticker or label on a page inked `ink`, for drawing apart from the rest of its
 * art (`FaceArt` with `lines={false}`), in its place among the page's elements. Each sits in the
 * face's upright frame (`artFrame`). A text, shape or photo has none: it is drawn with the page's art.
 */
export function inkLinesOf(el: FaceElement, ink: string): InkLine[] {
  if (el.kind === "text" || el.kind === "shape" || el.kind === "photo") return [];
  const paths = el.kind === "sticker" ? pathsOf(el).map((d) => stretchPath(d, el.w, el.h)) : [labelOf(el.label).path(el.w, el.h)];
  const width = el.kind === "sticker" ? lineOf(el) : stickerLine(el.w, el.h);
  const name = el.kind === "sticker" ? el.sticker : el.label;
  // Solid parts are painted with the picture, under what goes on after them.
  const piped = el.kind === "sticker" ? pipedParts(el.sticker) : [];
  const solid = el.kind === "sticker" ? [...solidParts(el.sticker), ...paperParts(el.sticker)] : [];
  return paths.flatMap((d, i) => (solid.includes(i) ? [] : [{ d, color: piped.includes(i) ? "#FFFFFF" : (el.color ?? ink), width, x: el.x, y: el.y, rotate: el.rotate, name }]));
}

/** The lines of all a face's stickers and labels, bottom up. */
export function inkLines(design: FaceDesign): InkLine[] {
  const ink = pageInk(design);
  return design.elements.flatMap((el) => inkLinesOf(el, ink));
}

/**
 * Artwork for one face, drawn in net coordinates (mm) and clipped to the face.
 * Pattern, photo and elements sit in the face's upright frame (`artFrame`),
 * so they read correctly once the net is folded.
 */
export function FaceArt({
  face,
  design,
  clipId,
  lines = true,
  ground = true,
  holes = [],
  outline,
}: {
  face: Face;
  design: FaceDesign;
  clipId: string;
  lines?: boolean;
  /** `false` leaves the page's colour, pattern and photo out, for elements drawn over them apart; or only one of them is drawn. */
  ground?: boolean | "colour" | "photo";
  /** Windows cut out of the face, as paths in net coordinates: the art leaves them open. */
  holes?: string[];
  /** The face's outline as cut, where its edges are shaped: the art keeps inside it. */
  outline?: Vec2[];
}) {
  const { cx, cy, rot, w, h } = artFrame(face);
  const poly = (outline ?? face.points).map((p) => p.join(",")).join(" ");
  const ink = pageInk(design);
  const place = design.photo ?? PHOTO_COVER;
  const photo = photoBox(place, { w, h });
  const { under, over } = layersAround(design);
  const art = (el: FaceElement) =>
    el.kind === "sticker" ? (
      <StickerArt key={el.id} el={el} color={ink} solidOnly={!lines} />
    ) : el.kind === "photo" ? (
      <PhotoArt key={el.id} src={el.image} at={{ ...el, wide: 1 }} size={el} />
    ) : el.kind === "shape" ? (
      <ShapeArt key={el.id} el={el} color={ink} />
    ) : el.kind === "label" ? (
      <LabelArt key={el.id} el={el} color={ink} lines={lines} />
    ) : (
      el.text && <TextArt key={el.id} el={el} color={ink} />
    );

  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <path d={`M${poly}Z${holes.join("")}`} clipRule="evenodd" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {(ground === true || ground === "colour") && <polygon data-ground points={poly} fill={design.fill} />}
        <g transform={`translate(${cx} ${cy}) rotate(${rot})`}>
          {ground === true && <Pattern face={face} design={design} />}
          {under.map(art)}
          {(ground === true || ground === "photo") && design.image && (
            <PhotoArt src={design.image} at={place} size={photo} />
          )}
          {over.map(art)}
        </g>
      </g>
    </g>
  );
}
