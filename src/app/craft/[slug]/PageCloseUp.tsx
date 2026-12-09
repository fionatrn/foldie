"use client";

import { useRef, useState } from "react";
import { panel, text, title } from "@/components/appStyles";
import { NetSvg } from "@/components/net/NetSvg";
import { BLANK_FACE, type Design, type FaceDesign, type FaceElement } from "@/lib/design";
import { resizeText, rotateText, textBox } from "@/lib/elements";
import { LINE } from "@/lib/line";
import { artFrame, type Face, type NetTemplate, type Vec2 } from "@/lib/net";

type Props = {
  net: NetTemplate;
  design: Design;
  face: Face;
  onSelect: (faceId: string) => void;
  /** The page's design changed (an element added, moved, sized, turned, rewritten or removed). */
  onChange: (next: FaceDesign) => void;
  /** The picked element on this page. */
  active: string | null;
  onActive: (id: string | null) => void;
  onBack: () => void;
};

type DragMode = "move" | "resize" | "turn";
type Drag = { mode: DragMode; start: Vec2; from: FaceElement };

/** How much of the neighbouring pages shows around the page, as a share of its longer side. */
const ROOM = 1.6;

/** Point of the net (mm) in the page's upright frame. */
function toFrame(face: Face, [x, y]: Vec2): Vec2 {
  const { cx, cy, rot } = artFrame(face);
  const a = (-rot * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
}

/**
 * One page of the net, zoomed in and turned the way it reads once folded.
 * Its neighbours stay in view, cut off and faded, and can be clicked to move on.
 * The SVG's own coordinates are the page's upright frame, so elements on the
 * page are drawn and edited in the same millimetres they are stored in.
 */
export function PageCloseUp({ net, design, face, onSelect, onChange, active, onActive, onBack }: Props) {
  const { cx, cy, rot, w, h } = artFrame(face);
  const side = Math.max(w, h) * ROOM;
  const half = side / 2;
  const outline = face.points.map((p) => toFrame(face, p).join(",")).join(" ");
  const page = design[face.id] ?? BLANK_FACE;
  const [editing, setEditing] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  // The element last pressed. A double-click is read from here rather than from
  // its target: once the SVG holds pointer capture, browsers send clicks to it.
  const pressed = useRef<string | null>(null);
  // While dragging, the element changes here and is saved once on letting go.
  const [draft, setDraft] = useState<FaceElement | null>(null);
  const elements = draft ? page.elements.map((e) => (e.id === draft.id ? draft : e)) : page.elements;

  /** Pointer position in the page's frame (mm). */
  const toPoint = (e: React.PointerEvent): Vec2 => {
    const r = svg.current!.getBoundingClientRect();
    return [-half + ((e.clientX - r.left) / r.width) * side, -half + ((e.clientY - r.top) / r.height) * side];
  };
  const startDrag = (e: React.PointerEvent, el: FaceElement, mode: DragMode) => {
    e.stopPropagation();
    pressed.current = el.id;
    onActive(el.id);
    if (e.button !== 0 || editing === el.id) return;
    drag.current = { mode, start: toPoint(e), from: el };
    svg.current!.setPointerCapture(e.pointerId);
  };
  const moveDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = toPoint(e);
    const el = d.from;
    if (d.mode === "resize") setDraft(resizeText(el, d.start, p));
    else if (d.mode === "turn") setDraft(rotateText(el, p));
    else setDraft({ ...el, x: el.x + p[0] - d.start[0], y: el.y + p[1] - d.start[1] });
  };
  const endDrag = () => {
    drag.current = null;
    if (!draft) return;
    setDraft(null);
    change(draft.id, draft);
  };

  const change = (id: string, patch: Partial<FaceElement>) =>
    onChange({ ...page, elements: page.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  const finishEditing = () => {
    const el = elements.find((e) => e.id === editing);
    setEditing(null);
    if (el && !el.text.trim()) {
      onChange({ ...page, elements: elements.filter((e) => e !== el) });
      onActive(null);
    }
  };
  // The text being written shows in the field, not twice.
  const shown: Design = editing
    ? { ...design, [face.id]: { ...page, elements: elements.filter((e) => e.id !== editing) } }
    : { ...design, [face.id]: { ...page, elements } };

  return (
    <section aria-label={`${face.name}, close up`} className={`${panel} flex min-h-[420px] flex-col px-5 pb-5 pt-4 sm:px-6 lg:min-h-0`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={title}>{face.name}</h2>
        <button type="button" onClick={onBack} className={`${text} text-ink-soft transition-colors hover:text-dusk`}>
          <span aria-hidden>← </span>Whole net
        </button>
      </div>
      <div className="grid min-h-0 flex-1 place-items-center py-4">
        <svg
          ref={svg}
          onPointerDown={() => (pressed.current = null)}
          onDoubleClick={() => pressed.current && setEditing(pressed.current)}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          viewBox={`${-half} ${-half} ${side} ${side}`}
          className="aspect-square h-full max-h-[68vh] w-full touch-none select-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g transform={`rotate(${-rot}) translate(${-cx} ${-cy})`}>
            <NetSvg net={net} design={shown} idPrefix="closeup" selected={face.id} onSelect={onSelect} nested />
          </g>
          {/* Fade everything but this page. */}
          <path
            d={`M${-side} ${-side}H${side}V${side}H${-side}Z M${outline.replaceAll(" ", " L")}Z`}
            fillRule="evenodd"
            fill="#F8F4EF"
            opacity={0.6}
            pointerEvents="none"
          />
          {elements.map((el) => (
            <ElementBox
              key={el.id}
              el={el}
              picked={el.id === active}
              handle={side / 70}
              onDrag={(e, mode) => startDrag(e, el, mode)}
              editing={el.id === editing}
              onText={(text) => change(el.id, { text })}
              onDone={finishEditing}
            />
          ))}
        </svg>
      </div>
    </section>
  );
}

/** The hit area and frame of one element, in the page's frame. */
function ElementBox({
  el,
  picked,
  handle,
  onDrag,
  editing,
  onText,
  onDone,
}: {
  el: FaceElement;
  picked: boolean;
  handle: number;
  onDrag: (e: React.PointerEvent, mode: DragMode) => void;
  editing: boolean;
  onText: (text: string) => void;
  onDone: () => void;
}) {
  const { w, h } = textBox(el);
  return (
    <g
      role="button"
      aria-label={`Text: ${el.text}`}
      aria-pressed={picked}
      transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
      className="cursor-move outline-none"
      onPointerDown={(e) => onDrag(e, "move")}
    >
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        fill="transparent"
        stroke={picked ? "#6A83A3" : "none"}
        strokeDasharray="4 3"
        strokeWidth={LINE}
        vectorEffect="non-scaling-stroke"
      />
      {editing && (
        <foreignObject x={-w / 2 - el.size} y={-h / 2} width={w + el.size * 2} height={h + el.size}>
          <textarea
            aria-label="Edit text"
            autoFocus
            value={el.text}
            onChange={(e) => onText(e.target.value)}
            onBlur={onDone}
            onKeyDown={(e) => e.key === "Escape" && onDone()}
            onPointerDown={(e) => e.stopPropagation()}
            className="block h-full w-full resize-none overflow-hidden bg-transparent p-0 text-center text-ink outline-none"
            style={{ fontSize: el.size, lineHeight: 1.2, fontFamily: "var(--font-swanky), cursive" }}
          />
        </foreignObject>
      )}
      {picked && !editing && (
        <>
          <line y1={-h / 2} y2={-h / 2 - handle * 4} stroke="#6A83A3" strokeWidth={LINE} vectorEffect="non-scaling-stroke" />
          <Handle label="Turn text" cx={0} cy={-h / 2 - handle * 4} r={handle} cursor="grab" onDrag={(e) => onDrag(e, "turn")} />
          <Handle label="Resize text" cx={w / 2} cy={h / 2} r={handle} cursor="nwse-resize" onDrag={(e) => onDrag(e, "resize")} />
        </>
      )}
    </g>
  );
}

function Handle({
  label,
  onDrag,
  cursor,
  ...circle
}: {
  label: string;
  cx: number;
  cy: number;
  r: number;
  cursor: string;
  onDrag: (e: React.PointerEvent) => void;
}) {
  return (
    <circle
      role="button"
      aria-label={label}
      {...circle}
      style={{ cursor }}
      fill="#FFFFFF"
      stroke="#6A83A3"
      strokeWidth={LINE}
      vectorEffect="non-scaling-stroke"
      onPointerDown={onDrag}
    />
  );
}
