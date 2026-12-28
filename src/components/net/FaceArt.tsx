import { accentOn, fontOf, inkOn, lineOn, pageLine, PHOTO_COVER, type FaceDesign, type FaceElement, type LabelElement, type ShapeElement, type StickerElement, type TextElement } from "@/lib/design";
import { labelText, photoBox, textBox } from "@/lib/elements";
import { labelOf } from "@/lib/labels";
import { artFrame, type Face, type Vec2 } from "@/lib/net";
import { pagePattern, type Mark } from "@/lib/patterns";
import { shapeOf } from "@/lib/shapes";
import { paperParts, pathsOf, pipedParts, solidParts, stretchPath } from "@/lib/stickers";

/** A page's pattern, about its middle. */
function Pattern({ id, w, h, color }: { id: FaceDesign["pattern"]; w: number; h: number; color: string }) {
  return pagePattern(id, { w, h }).map((m, i) => <PatternMark key={i} mark={m} d={m.d} color={color} width={m.line} />);
}

/** One mark of a pattern along `d`, its line `width` wide where it has one. */
export function PatternMark({ mark, d, color, width }: { mark: Mark; d: string; color: string; width?: number }) {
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
 * its points, never by scaling the drawing, so its line is one width all round. `most` is how wide
 * its page's lines are (`pageLine`); `solidOnly`, only its paper and solid parts (the folded view
 * draws its lines apart, over the picture).
 */
export function StickerArt({ el, color, most, solidOnly }: { el: Pick<StickerElement, "sticker" | "x" | "y" | "w" | "h" | "rotate" | "color" | "flipX" | "flipY">; color: string; most?: number; solidOnly?: boolean }) {
  return (
    <g
      data-sticker={el.sticker}
      transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
      fill="none"
      stroke={el.color ?? color}
      strokeWidth={lineOn({ ...el, kind: "sticker" }, most)}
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
 * One text sticker (`most`, as for a sticker): its outline, drawn for its own width and height so the line is one width all
 * round, and its words set to fit inside, in the same ink.
 */
export function LabelArt({ el, color, most, lines = true }: { el: LabelElement; color: string; most?: number; lines?: boolean }) {
  const ink = el.color ?? color;
  return (
    <g>
      {lines && <path
        data-label={el.label}
        d={labelOf(el.label).path(el.w, el.h)}
        transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
        fill="none"
        stroke={ink}
        strokeWidth={lineOn(el, most)}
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
  most,
}: {
  el: Pick<ShapeElement, "shape" | "x" | "y" | "w" | "h" | "rotate" | "color" | "filled" | "fill" | "outline" | "line" | "radius">;
  color: string;
  most?: number;
}) {
  const width = lineOn({ ...el, kind: "shape" }, most);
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

/** The ink that reads on a page: white over a photo, else the one that suits its colour. */
export const pageInk = (design: FaceDesign) => (design.image ? "#FFFFFF" : inkOn(design.fill));

/** A sticker's or label's line on a face: its path, ink and width (mm), where it sits, and which sticker or label it is. */
export type InkLine = { d: string; color: string; width: number; x: number; y: number; rotate: number; name: string };

/**
 * The lines of one sticker or label on a page inked `ink`, for drawing apart from the rest of its
 * art (`FaceArt` with `lines={false}`), in its place among the page's elements. Each sits in the
 * face's upright frame (`artFrame`), as wide as the page's lines (`most`). A text or shape has none: it is drawn with the page's art.
 */
export function inkLinesOf(el: FaceElement, ink: string, most: number): InkLine[] {
  if (el.kind === "text" || el.kind === "shape") return [];
  const paths = el.kind === "sticker" ? pathsOf(el).map((d) => stretchPath(d, el.w, el.h)) : [labelOf(el.label).path(el.w, el.h)];
  const width = lineOn(el, most);
  const name = el.kind === "sticker" ? el.sticker : el.label;
  // Solid parts are painted with the picture, under what goes on after them.
  const piped = el.kind === "sticker" ? pipedParts(el.sticker) : [];
  const solid = el.kind === "sticker" ? [...solidParts(el.sticker), ...paperParts(el.sticker)] : [];
  return paths.flatMap((d, i) => (solid.includes(i) ? [] : [{ d, color: piped.includes(i) ? "#FFFFFF" : (el.color ?? ink), width, x: el.x, y: el.y, rotate: el.rotate, name }]));
}

/** The lines of all a face's stickers and labels, bottom up. */
export function inkLines(design: FaceDesign): InkLine[] {
  const ink = pageInk(design);
  const most = pageLine(design);
  return design.elements.flatMap((el) => inkLinesOf(el, ink, most));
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
  const most = pageLine(design);
  const place = design.photo ?? PHOTO_COVER;
  const photo = photoBox(place, { w, h });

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
          {ground === true && <Pattern id={design.pattern} w={w} h={h} color={accentOn(design.fill)} />}
          {(ground === true || ground === "photo") && design.image && (
            <image
              href={design.image}
              transform={`translate(${place.x} ${place.y}) rotate(${place.rotate})${place.flipX || place.flipY ? ` scale(${place.flipX ? -1 : 1} ${place.flipY ? -1 : 1})` : ""}`}
              x={-photo.w / 2}
              y={-photo.h / 2}
              width={photo.w}
              height={photo.h}
              preserveAspectRatio="xMidYMid slice"
            />
          )}
          {design.elements.map((el) =>
            el.kind === "sticker" ? (
              <StickerArt key={el.id} el={el} color={ink} most={most} solidOnly={!lines} />
            ) : el.kind === "shape" ? (
              <ShapeArt key={el.id} el={el} color={ink} most={most} />
            ) : el.kind === "label" ? (
              <LabelArt key={el.id} el={el} color={ink} most={most} lines={lines} />
            ) : (
              el.text && <TextArt key={el.id} el={el} color={ink} />
            ),
          )}
        </g>
      </g>
    </g>
  );
}
