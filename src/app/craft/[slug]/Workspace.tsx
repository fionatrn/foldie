"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { NetSvg } from "@/components/net/NetSvg";
import {
  apply,
  blend,
  fitNet,
  fitPage,
  frameMatrix,
  invert,
  multiply,
  panBy,
  turnAt,
  viewMatrix,
  zoomAbout,
  type Camera,
  type Matrix,
} from "@/lib/camera";
import { BLANK_FACE, type Design, type FaceDesign, type FaceElement } from "@/lib/design";
import { resizeText, rotateText, textBox } from "@/lib/elements";
import { LINE } from "@/lib/line";
import type { NetTemplate, Vec2 } from "@/lib/net";

export type WorkspaceHandle = {
  /** Glide to one page, upright, filling the view. */
  zoomToPage: (faceId: string) => void;
};

type Props = {
  net: NetTemplate;
  design: Design;
  /** The page being worked on; null when nothing is picked. */
  selected: string | null;
  onSelect: (faceId: string | null) => void;
  /** The selected page's design changed (an element added, moved, sized, turned, rewritten or removed). */
  onChange: (next: FaceDesign) => void;
  /** The picked element on the selected page. */
  active: string | null;
  onActive: (id: string | null) => void;
  ref?: Ref<WorkspaceHandle>;
};

type DragMode = "move" | "resize" | "turn";
type Drag = { mode: DragMode; start: Vec2; from: FaceElement };

/** Size used before the view has been measured (and in tests, where nothing has a size). */
const FALLBACK = 600;
/** Radius (px) of the turn and resize handles on screen. */
const HANDLE_PX = 11;
/** Movement (px) before a press becomes a pan rather than a click. */
const SLOP = 4;
/** How far in and out you can go, relative to the whole net filling the view. */
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 14;
/** Zoomed in at least this share of the way to a page: picking another one glides to it. */
const CLOSE = 0.35;

const reducedMotion = () =>
  typeof window === "undefined" || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * The working surface: the whole flat net, zoomable and movable with a mouse
 * wheel, a trackpad (pinch to zoom, two fingers to move) or touch (pinch,
 * drag). Zoomed in on the selected page the view turns so the page reads
 * upright, and its text can be placed, sized, turned and written in place.
 * Every page but the selected one is faded back; clicking the paper around
 * the net picks nothing.
 */
export function Workspace({ net, design, selected, onSelect, onChange, active, onActive, ref }: Props) {
  const face = net.faces.find((f) => f.id === selected) ?? null;
  const page = (selected && design[selected]) || BLANK_FACE;

  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<[number, number]>([FALLBACK, FALLBACK]);
  const [w, h] = size;
  const [cam, setCamState] = useState<Camera>(() => fitNet(net, FALLBACK, FALLBACK));
  const camRef = useRef(cam);
  const sizeRef = useRef(size);
  const faceRef = useRef(face);
  useEffect(() => {
    faceRef.current = face;
  }, [face]);
  const glide = useRef<number | null>(null);

  const setCam = useCallback((next: Camera) => {
    camRef.current = next;
    setCamState(next);
  }, []);
  const stopGlide = () => {
    if (glide.current !== null) cancelAnimationFrame(glide.current);
    glide.current = null;
  };
  const glideTo = useCallback(
    (to: Camera) => {
      stopGlide();
      const from = camRef.current;
      if (reducedMotion() || typeof requestAnimationFrame === "undefined") return setCam(to);
      const t0 = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / 320);
        setCam(t >= 1 ? to : blend(from, to, easeOut(t)));
        glide.current = t >= 1 ? null : requestAnimationFrame(step);
      };
      glide.current = requestAnimationFrame(step);
    },
    [setCam],
  );

  // Measure the view; the first real size fits the whole net into it.
  const fitted = useRef(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const next: [number, number] = [el.clientWidth || FALLBACK, el.clientHeight || FALLBACK];
      sizeRef.current = next;
      setSize(next);
      if (!fitted.current && el.clientWidth) {
        fitted.current = true;
        setCam(fitNet(net, ...next));
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [net, setCam]);

  useImperativeHandle(ref, () => ({ zoomToPage: (id) => {
    const f = net.faces.find((x) => x.id === id);
    if (f) glideTo(fitPage(f, ...sizeRef.current));
  } }), [net, glideTo]);

  const zoomLimits = () => {
    const base = fitNet(net, ...sizeRef.current).s;
    return [base * MIN_ZOOM, base * MAX_ZOOM] as const;
  };
  /** Zoom by `factor` about screen point `at`, turning towards the selected page on the way in. */
  const zoomBy = useCallback(
    (factor: number, at?: Vec2) => {
      stopGlide();
      const [vw, vh] = sizeRef.current;
      const c = camRef.current;
      const [lo, hi] = zoomLimits();
      const s = Math.min(hi, Math.max(lo, c.s * factor));
      const r = turnAt(s, faceRef.current, net, vw, vh);
      setCam(zoomAbout(c, s, r, at ?? [vw / 2, vh / 2], vw, vh));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- zoomLimits reads refs only
    [net, setCam],
  );

  // A new page picked: zoomed in, glide over to it; further out, just turn the view to suit it.
  const shownFace = useRef(face);
  useEffect(() => {
    const prev = shownFace.current;
    shownFace.current = face;
    if (prev === face) return;
    const [vw, vh] = sizeRef.current;
    const c = camRef.current;
    const lo = fitNet(net, vw, vh).s;
    const close = prev ? (c.s - lo) / (fitPage(prev, vw, vh).s - lo) : 0;
    if (face && close >= CLOSE) glideTo(fitPage(face, vw, vh));
    else glideTo(zoomAbout(c, c.s, turnAt(c.s, face, net, vw, vh), [vw / 2, vh / 2], vw, vh));
  }, [face, net, glideTo]);

  // Wheel and Safari's pinch gestures need non-passive listeners to keep the page itself from zooming.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    let lastTrackpad = 0;
    const local = (e: { clientX: number; clientY: number }): Vec2 => {
      const r = el.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (e.ctrlKey) return zoomBy(Math.exp(-dy * 0.01), local(e)); // trackpad pinch (and ctrl + wheel)
      // A mouse wheel moves in big single steps; a trackpad in a stream of small ones, often sideways too.
      const wheel = e.deltaMode !== 0 || (dx === 0 && Math.abs(dy) >= 50 && e.timeStamp - lastTrackpad > 400);
      if (wheel) return zoomBy(Math.exp(-dy * 0.0015), local(e));
      lastTrackpad = e.timeStamp;
      stopGlide();
      setCam(panBy(camRef.current, [-dx, -dy]));
    };
    let gestureStart = 1;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gestureStart = camRef.current.s;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const g = e as Event & { scale: number; clientX: number; clientY: number };
      zoomBy((gestureStart * g.scale) / camRef.current.s, local(g));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGestureStart);
    el.addEventListener("gesturechange", onGestureChange);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGestureChange);
    };
  }, [zoomBy, setCam]);

  // ---- Pointers: panning and pinching the view, or dragging an element ----

  const view = viewMatrix(cam, w, h);
  const frame = face ? multiply(view, frameMatrix(face)) : null;

  const pointers = useRef(new Map<number, Vec2>());
  const pressStart = useRef<Vec2 | null>(null);
  /** The press turned into a pan or pinch: the click that follows picks nothing. */
  const moved = useRef(false);
  const drag = useRef<Drag | null>(null);
  // The element last pressed. A double-click is read from here rather than from
  // its target: once the SVG holds pointer capture, browsers send clicks to it.
  const pressed = useRef<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [panning, setPanning] = useState(false);
  // While dragging, the element changes here and is saved once on letting go.
  const [draft, setDraft] = useState<FaceElement | null>(null);
  const elements = draft ? page.elements.map((e) => (e.id === draft.id ? draft : e)) : page.elements;

  const local = (e: React.PointerEvent | React.MouseEvent): Vec2 => {
    const r = svg.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  /** Pointer position in the selected page's upright frame (mm). */
  const toFrame = (e: React.PointerEvent): Vec2 => apply(invert(frame!), local(e));

  const startDrag = (e: React.PointerEvent, el: FaceElement, mode: DragMode) => {
    e.stopPropagation();
    pressed.current = el.id;
    onActive(el.id);
    if (e.button !== 0 || editing === el.id) return;
    stopGlide();
    drag.current = { mode, start: toFrame(e), from: el };
    svg.current!.setPointerCapture(e.pointerId);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    pressed.current = null;
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
    stopGlide();
    pointers.current.set(e.pointerId, local(e));
    if (pointers.current.size === 1) {
      pressStart.current = local(e);
      moved.current = false;
    } else {
      moved.current = true; // a second finger: this is a pinch, not a tap
      setPanning(true);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d) {
      const p = toFrame(e);
      const el = d.from;
      if (d.mode === "resize") setDraft(resizeText(el, d.start, p));
      else if (d.mode === "turn") setDraft(rotateText(el, p));
      else setDraft({ ...el, x: el.x + p[0] - d.start[0], y: el.y + p[1] - d.start[1] });
      return;
    }
    const all = pointers.current;
    const before = all.get(e.pointerId);
    if (!before) return;
    const now = local(e);
    if (all.size >= 2) {
      const ids = [...all.keys()].slice(0, 2);
      const [a0, b0] = ids.map((id) => all.get(id)!);
      all.set(e.pointerId, now);
      if (!ids.includes(e.pointerId)) return;
      const [a, b] = ids.map((id) => all.get(id)!);
      const mid0: Vec2 = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2];
      const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const ratio = Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(1, Math.hypot(a0[0] - b0[0], a0[1] - b0[1]));
      setCam(panBy(camRef.current, [mid[0] - mid0[0], mid[1] - mid0[1]]));
      zoomBy(ratio, mid);
      return;
    }
    const start = pressStart.current!;
    if (!moved.current && Math.hypot(now[0] - start[0], now[1] - start[1]) < SLOP) return;
    if (!moved.current) {
      moved.current = true;
      setPanning(true);
      svg.current!.setPointerCapture(e.pointerId);
    }
    all.set(e.pointerId, now);
    setCam(panBy(camRef.current, [now[0] - before[0], now[1] - before[1]]));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) setPanning(false);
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
  const shown: Design = selected
    ? { ...design, [selected]: { ...page, elements: elements.filter((e) => e.id !== editing) } }
    : design;
  const pageOf = (target: EventTarget) => (target as Element).closest?.("[data-face]")?.getAttribute("data-face") ?? null;
  /** Element handles keep one size on screen, whatever the zoom. */
  const handle = HANDLE_PX / cam.s;
  const writing = frame && elements.find((e) => e.id === editing);
  const lo = fitNet(net, w, h).s * MIN_ZOOM;

  return (
    <div ref={box} className="relative min-h-0 flex-1 overflow-hidden rounded-[10px]">
      <svg
        ref={svg}
        role="application"
        aria-label="Net, zoomable"
        aria-roledescription="zoomable net"
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={(e) => {
          // Pages pick themselves (see NetSvg); the paper around them picks nothing.
          if (moved.current || pressed.current || pageOf(e.target)) return;
          onSelect(null);
          onActive(null);
        }}
        onDoubleClick={(e) => {
          if (pressed.current) return setEditing(pressed.current);
          const id = pageOf(e.target);
          if (id) glideTo(fitPage(net.faces.find((f) => f.id === id)!, w, h));
          else glideTo(fitNet(net, w, h));
        }}
        className={`absolute inset-0 block size-full touch-none select-none ${panning ? "cursor-grabbing" : "cursor-grab"}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <g transform={`matrix(${view.join(" ")})`}>
          <NetSvg
            net={net}
            design={shown}
            idPrefix="craft-net"
            selected={selected}
            onSelect={(id) => {
              if (moved.current) return;
              onSelect(id);
              if (id !== selected) onActive(null);
            }}
            nested
          />
        </g>
        {frame && (
          <g data-page-frame transform={`matrix(${frame.join(" ")})`}>
            {elements.map((el) => (
              <ElementBox
                key={el.id}
                el={el}
                picked={el.id === active}
                handle={handle}
                onDrag={(e, mode) => startDrag(e, el, mode)}
                editing={el.id === editing}
              />
            ))}
          </g>
        )}
      </svg>

      {/* The text being written: plain HTML at screen size over the page, so the caret is a normal hairline at any zoom. */}
      {writing && frame && <TextField el={writing} frame={frame} onText={(text) => change(writing.id, { text })} onDone={finishEditing} />}

      <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-white/90 p-1 shadow-[0_4px_14px_-6px_rgba(58,56,54,0.35)] backdrop-blur">
        <ZoomButton label="Zoom out" disabled={cam.s <= lo * 1.001} onClick={() => zoomBy(1 / 1.4)}>
          <path d="M4 9h10" />
        </ZoomButton>
        <ZoomButton label="Zoom in" onClick={() => zoomBy(1.4)}>
          <path d="M4 9h10M9 4v10" />
        </ZoomButton>
        <ZoomButton label="Whole net" onClick={() => glideTo(fitNet(net, w, h))}>
          <path d="M3 7V3h4M11 3h4v4M15 11v4h-4M7 15H3v-4" />
        </ZoomButton>
      </div>
    </div>
  );
}

function ZoomButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-8 place-items-center rounded-full text-ink transition-colors hover:bg-[#E7EDF3] hover:text-dusk disabled:pointer-events-none disabled:opacity-35"
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

/** The hit area and frame of one element, in the page's frame. */
function ElementBox({
  el,
  picked,
  handle,
  onDrag,
  editing,
}: {
  el: FaceElement;
  picked: boolean;
  handle: number;
  onDrag: (e: React.PointerEvent, mode: DragMode) => void;
  editing: boolean;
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
      {picked && !editing && (
        <>
          <line y1={-h / 2} y2={-h / 2 - handle * 2} stroke="#6A83A3" strokeWidth={LINE} vectorEffect="non-scaling-stroke" />
          <Handle label="Turn text" cx={0} cy={-h / 2 - handle * 3} r={handle} cursor="grab" onDrag={(e) => onDrag(e, "turn")}>
            {/* A circling arrow: turn */}
            <path d="M0 -4.5A4.5 4.5 0 1 1 -4.5 0" />
            <path d="M-6.8 -1.8L-4.5 0.6L-2.2 -1.8" />
          </Handle>
          <Handle label="Resize text" cx={w / 2} cy={h / 2} r={handle} cursor="nwse-resize" onDrag={(e) => onDrag(e, "resize")}>
            {/* A two-headed arrow along the corner: size */}
            <path d="M-3.8 -3.8L3.8 3.8" />
            <path d="M-3.8 0V-3.8H0M3.8 0V3.8H0" />
          </Handle>
        </>
      )}
    </g>
  );
}

function Handle({
  label,
  onDrag,
  cursor,
  cx,
  cy,
  r,
  children,
}: {
  label: string;
  cx: number;
  cy: number;
  r: number;
  cursor: string;
  onDrag: (e: React.PointerEvent) => void;
  children: React.ReactNode;
}) {
  // Drawn in screen pixels (HANDLE_PX across the radius), scaled into the page's millimetres.
  return (
    <g
      role="button"
      aria-label={label}
      transform={`translate(${cx} ${cy}) scale(${r / HANDLE_PX})`}
      style={{ cursor }}
      onPointerDown={onDrag}
    >
      <title>{label}</title>
      <circle r={HANDLE_PX} fill="#FFFFFF" stroke="#6A83A3" strokeWidth={LINE} vectorEffect="non-scaling-stroke" />
      <g
        fill="none"
        stroke="#6A83A3"
        strokeWidth={LINE * 0.9}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      >
        {children}
      </g>
    </g>
  );
}

/**
 * The field for writing an element's text, laid over the SVG in screen
 * pixels: placed, turned and sized to match the text on the page.
 */
function TextField({
  el,
  frame,
  onText,
  onDone,
}: {
  el: FaceElement;
  /** The selected page's frame (mm) to screen (px). */
  frame: Matrix;
  onText: (text: string) => void;
  onDone: () => void;
}) {
  const { w, h } = textBox(el);
  const s = Math.hypot(frame[0], frame[1]);
  const turn = (Math.atan2(frame[1], frame[0]) * 180) / Math.PI + el.rotate;
  const [x, y] = apply(frame, [el.x, el.y]);
  const width = (w + el.size * 2) * s;
  const height = (h + el.size) * s;
  return (
    <textarea
      aria-label="Edit text"
      autoFocus
      value={el.text}
      onChange={(e) => onText(e.target.value)}
      onBlur={onDone}
      onKeyDown={(e) => e.key === "Escape" && onDone()}
      className="absolute m-0 block resize-none overflow-hidden border-0 bg-transparent p-0 text-center text-ink caret-dusk outline-none"
      style={{
        left: x - width / 2,
        top: y - (h / 2) * s,
        width,
        height,
        transformOrigin: `${width / 2}px ${(h / 2) * s}px`,
        transform: `rotate(${turn}deg)`,
        fontSize: el.size * s,
        lineHeight: 1.2,
        fontFamily: "var(--font-swanky), cursive",
        // The box around the text already shows where you write; the global focus ring would double it.
        outline: "none",
      }}
    />
  );
}
