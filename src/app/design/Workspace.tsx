"use client";

import { CURSORS, resizeCursor } from "@/components/cursors";
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import { pageInk } from "@/components/net/FaceArt";
import { NetSvg } from "@/components/net/NetSvg";
import {
  apply,
  blend,
  fitNet,
  fitPage,
  frameMatrix,
  invert,
  multiply,
  nextQuarter,
  panBy,
  snapTurn,
  viewMatrix,
  wrap,
  zoomAbout,
  type Camera,
  type Matrix,
} from "@/lib/camera";
import {
  BLANK_FACE,
  fontOf,
  hasWords,
  markFor,
  PHOTO_COVER,
  PHOTO_ID,
  type Design,
  type FaceDesign,
  type FaceElement,
  type PhotoPlace,
  type TextElement,
} from "@/lib/design";
import { usePhotoShape } from "./usePhotoShape";
import { coveringPhoto, elementBox, type Grip, labelText, layersAround, photoBox, resizeElement, resizePhoto, rotateText, stretchElement, stretchPhoto, textBox, uncutPhoto, isUncut } from "@/lib/elements";
import { cropPhoto, placeOfPhoto, pullCrop, slideCrop, wholePicture } from "@/lib/crop";
import { PhotoArt } from "@/components/net/FaceArt";
import { LINE } from "@/lib/line";
import { artFrame, type Face, type NetTemplate, type Vec2 } from "@/lib/net";
import { labelOf } from "@/lib/labels";
import { shapeOf } from "@/lib/shapes";
import { stickerOf } from "@/lib/stickers";
import { freeHand, MIDDLE_SNAP, snapMiddle } from "@/lib/snap";
import type { Room } from "@/lib/room";
import { ViewControls } from "./ViewControls";
import { cssPoint } from "@/lib/zoom";

export type WorkspaceHandle = {
  /** Glide to one page, the way round it was last turned, filling the view. */
  zoomToPage: (faceId: string) => void;
  /** How far the picked page is turned on screen, to the nearest quarter: 0 upright, 1 a quarter clockwise, up to 3. */
  pageQuarter: () => number;
};

type Props = {
  net: NetTemplate;
  design: Design;
  /** The selected page as it is shown, with a colour tried out on it. Changes start from the design itself, never from this. */
  tryOn?: (page: FaceDesign) => FaceDesign;
  /** The page being worked on; null when nothing is picked. */
  selected: string | null;
  onSelect: (faceId: string | null) => void;
  /** Degrees a page was last turned, clockwise from its own right way up: how it shows when it is picked. */
  turnOf: (faceId: string) => number;
  /** The picked page was turned by hand, to `deg` from its own right way up. */
  onTurn: (faceId: string, deg: number) => void;
  /**
   * The selected page's design changed (an element added, moved, sized, turned, rewritten or removed).
   * Changes with the same `group` one after another are one step to undo: a text written letter by letter.
   */
  onChange: (next: FaceDesign, group?: string) => void;
  /** The picked element on the selected page. */
  active: string | null;
  onActive: (id: string | null) => void;
  /** The picked photo is being cropped: a frame over the whole of it is all there is to work on. */
  cropping?: boolean;
  /** A click out of that frame: the cropping is over. */
  onCropped?: () => void;
  /** Pixels at each edge that floating tools cover: pages and the whole net fit into the rest. */
  room?: Room;
  /** Where the zoom and turn buttons go; none while the net is out of sight. */
  controls?: HTMLElement | null;
  className?: string;
  ref?: Ref<WorkspaceHandle>;
};

export type { Room };

type DragMode = "crop" | "move" | "resize" | "turn" | "width" | "height";
type Drag = { mode: DragMode; grip: Grip; start: Vec2 } & ({ from: FaceElement } | { from: PhotoPlace; photo: true });

/** Size used before the view has been measured (and in tests, where nothing has a size). */
const FALLBACK = 600;
/** Radius (px) of the turn and resize handles on screen. */
const HANDLE_PX = 11;
/** Movement (px) before a press becomes a pan rather than a click. */
const SLOP = 4;
/** How far (px) past its dashed frame a press still lands in the text being written: its last letter sits right at the edge. */
const FRAME_SLOP = 4;
/** Most time (ms) between two taps that count as one double tap. */
const DOUBLE_TAP = 400;
/** How far in and out you can go, relative to the whole net filling the view. */
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 14;
/** Degrees the view turns per pixel dragged sideways on the turn dial. */
const DIAL = 0.6;


/** The bottom-right corner: where the resize handle shows, and the grip of drags that need none. */
const CORNER: Grip = [1, 1];

/**
 * The cursor each kind of drag shows, on its handle and while it goes on, for a box turned `turn`
 * degrees on screen and held by `grip`: its sizing arrows turn with it.
 */
function dragCursor(mode: DragMode, turn: number, grip: Grip = CORNER): string {
  if (mode === "crop") return dragCursor(!grip[0] && !grip[1] ? "move" : grip[0] && grip[1] ? "resize" : grip[0] ? "width" : "height", turn, grip);
  if (mode === "move") return CURSORS.move;
  if (mode === "turn") return CURSORS.turn;
  if (mode === "resize") return resizeCursor(turn + (grip[0] === grip[1] ? 45 : -45));
  return resizeCursor(turn + (mode === "width" ? 0 : 90));
}

/** A fit (`fit` gives one for a view of w × h) into the part of the view the tools leave free. */
function inRoom(fit: (w: number, h: number) => Camera, [vw, vh]: [number, number], r?: Room): Camera {
  const fw = vw - (r?.left ?? 0) - (r?.right ?? 0);
  const fh = vh - (r?.top ?? 0) - (r?.bottom ?? 0);
  // Too little left over (a small screen): the tools sit over the piece, and it fits the whole view.
  if (!r || fw < 320 || fh < 240) return fit(vw, vh);
  const c = fit(fw, fh);
  // Off the middle by d on screen: move the camera back through the view's turn and scale.
  const [dx, dy] = [(r.left - r.right) / 2, (r.top - r.bottom) / 2];
  const t = (c.r * Math.PI) / 180;
  const [cos, sin] = [Math.cos(t), Math.sin(t)];
  return { ...c, x: c.x - (dx * cos + dy * sin) / c.s, y: c.y - (-dx * sin + dy * cos) / c.s };
}

const reducedMotion = () =>
  typeof window === "undefined" || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * The working surface: the whole flat net, zoomable and movable with a mouse
 * wheel, a trackpad (pinch to zoom, two fingers to move) or touch (pinch,
 * drag). Picking a page glides to it, turned so it reads the right way up,
 * and its text can be placed, sized, turned and written in place. The view
 * can also be turned by hand (the turn dial, two fingers), settling on 0, 90,
 * 180 or 270 degrees when it comes close.
 * Every page but the selected one is faded back; clicking the paper around
 * the net picks nothing.
 */
export function Workspace({ net, design, tryOn = (page) => page, selected, onSelect, turnOf, onTurn, onChange, active, onActive, cropping = false, onCropped, room, controls, className = "", ref }: Props) {
  const face = net.faces.find((f) => f.id === selected) ?? null;
  const page = (selected && design[selected]) || BLANK_FACE;

  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<[number, number]>([FALLBACK, FALLBACK]);
  const [w, h] = size;
  const [cam, setCamState] = useState<Camera>(() => fitNet(net, FALLBACK, FALLBACK));
  const camRef = useRef(cam);
  const sizeRef = useRef(size);
  const glide = useRef<number | null>(null);
  const roomRef = useRef(room);
  useLayoutEffect(() => {
    roomRef.current = room;
  }, [room]);
  // In handlers and effects the room comes from the ref; while drawing, from the prop.
  const netFit = useCallback((size: [number, number]) => inRoom((vw, vh) => fitNet(net, vw, vh), size, roomRef.current), [net]);
  const pageFit = useCallback((f: Face, size: [number, number]) => inRoom((vw, vh) => fitPage(f, vw, vh, turnOf(f.id)), size, roomRef.current), [turnOf]);


  const setCam = useCallback((next: Camera) => {
    camRef.current = next;
    setCamState(next);
  }, []);
  const stopGlide = () => {
    if (glide.current !== null) cancelAnimationFrame(glide.current);
    glide.current = null;
  };
  /** What the view keeps fitted while the stage or the room around it changes size: a page, the whole net, or nothing once zoomed or moved by hand. */
  const follow = useRef<Face | "net" | null>("net");
  const glideTo = useCallback(
    (to: Camera, aim: Face | "net" | null = null) => {
      stopGlide();
      follow.current = aim;
      const from = camRef.current;
      if (reducedMotion() || typeof requestAnimationFrame === "undefined") return setCam(to);
      // The glide starts on its first frame: a frame's time need not count from where performance.now() does.
      let t0: number | null = null;
      const step = (now: number) => {
        t0 ??= now;
        const t = Math.min(1, (now - t0) / 320);
        setCam(t >= 1 ? to : blend(from, to, easeOut(t)));
        glide.current = t >= 1 ? null : requestAnimationFrame(step);
      };
      glide.current = requestAnimationFrame(step);
    },
    [setCam],
  );

  /** A press holds a glide still. Let go without moving the view, the glide goes on to where it was going. */
  const held = useRef(false);
  const holdGlide = () => {
    held.current ||= glide.current !== null;
    stopGlide();
  };
  const resumeGlide = () => {
    const aim = follow.current;
    if (held.current && aim) glideTo(aim === "net" ? netFit(sizeRef.current) : pageFit(aim, sizeRef.current), aim);
    held.current = false;
  };

  // Measure the view.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const next: [number, number] = [el.clientWidth || FALLBACK, el.clientHeight || FALLBACK];
      if (next[0] === sizeRef.current[0] && next[1] === sizeRef.current[1]) return;
      sizeRef.current = next;
      setSize(next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A bigger or smaller screen, or cards taking more or less of it: the page (or the whole net) refits to the room left,
  // until it is zoomed, moved or turned by hand.
  useLayoutEffect(() => {
    const aim = follow.current;
    if (!aim) return;
    stopGlide();
    setCam(aim === "net" ? netFit(size) : pageFit(aim, size));
  }, [size, room, netFit, pageFit, setCam]);

  useImperativeHandle(ref, () => ({ zoomToPage: (id) => {
    const f = net.faces.find((x) => x.id === id);
    if (f) glideTo(pageFit(f, sizeRef.current), f);
  }, pageQuarter: () => {
    const quarters = Math.round((camRef.current.r + (face?.upright ?? 0)) / 90);
    return ((quarters % 4) + 4) % 4;
  } }), [net, face, glideTo, pageFit]);

  const zoomLimits = () => {
    const base = netFit(sizeRef.current).s;
    return [base * MIN_ZOOM, base * MAX_ZOOM] as const;
  };
  /** Zoom by `factor` about screen point `at`, keeping the view turned as it is. */
  const zoomBy = useCallback(
    (factor: number, at?: Vec2) => {
      stopGlide();
      follow.current = null;
      const [vw, vh] = sizeRef.current;
      const c = camRef.current;
      const [lo, hi] = zoomLimits();
      const s = Math.min(hi, Math.max(lo, c.s * factor));
      setCam(zoomAbout(c, s, c.r, at ?? [vw / 2, vh / 2], vw, vh));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- zoomLimits reads refs only
    [net, setCam],
  );
  /** The view turned by hand to `deg`: with a page picked, that is its right way up from now on. */
  const keepTurn = useCallback(
    (deg: number) => {
      if (face) onTurn(face.id, Math.round(wrap(deg + (face.upright ?? 0)) * 1000) / 1000);
    },
    [face, onTurn],
  );
  /** Turn the view to `deg` about screen point `at` (the middle by default). */
  const turnTo = useCallback(
    (deg: number, at?: Vec2) => {
      stopGlide();
      follow.current = null;
      const [vw, vh] = sizeRef.current;
      const c = camRef.current;
      setCam(zoomAbout(c, c.s, deg, at ?? [vw / 2, vh / 2], vw, vh));
      keepTurn(deg);
    },
    [setCam, keepTurn],
  );

  // A new page picked: glide to it, centred, the way round it was last turned and filling the view, however far out you were.
  // The page let go: glide back out to the whole net, so the next page is there to pick.
  const shownFace = useRef(face);
  useEffect(() => {
    const prev = shownFace.current;
    shownFace.current = face;
    if (prev === face) return;
    glideTo(face ? pageFit(face, sizeRef.current) : netFit(sizeRef.current), face ?? "net");
  }, [face, glideTo, pageFit, netFit]);

  // Wheel and Safari's pinch gestures need non-passive listeners to keep the page itself from zooming.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    let lastTrackpad = 0;
    const local = (e: { clientX: number; clientY: number }): Vec2 => cssPoint(el, e);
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
      follow.current = null;
      setCam(panBy(camRef.current, [-dx, -dy]));
    };
    let gestureStart = 1;
    let gestureTurn = 0;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gestureStart = camRef.current.s;
      gestureTurn = camRef.current.r;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const g = e as Event & { scale: number; rotation: number; clientX: number; clientY: number };
      zoomBy((gestureStart * g.scale) / camRef.current.s, local(g));
      turnTo(snapTurn(gestureTurn + (g.rotation || 0)), local(g));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGestureStart);
    el.addEventListener("gesturechange", onGestureChange);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGestureChange);
    };
  }, [zoomBy, turnTo, setCam]);

  // ---- Pointers: panning and pinching the view, or dragging an element ----

  const view = viewMatrix(cam, w, h);
  const frame = face ? multiply(view, frameMatrix(face)) : null;
  /** How far the selected page's frame is turned on screen, in degrees. */
  const frameTurn = frame ? (Math.atan2(frame[1], frame[0]) * 180) / Math.PI : 0;

  const pointers = useRef(new Map<number, Vec2>());
  const pressStart = useRef<Vec2 | null>(null);
  /** The press turned into a pan or pinch: the click that follows picks nothing. */
  const moved = useRef(false);
  /** The turn the fingers or the turn dial ask for, before it settles on a straight one. */
  const turnRaw = useRef(0);
  /** The view's turn when the turn dial was pressed. */
  const dialFrom = useRef(0);
  const drag = useRef<Drag | null>(null);
  // The element last pressed. A double-click is read from here rather than from
  // its target: once the SVG holds pointer capture, browsers send clicks to it.
  const pressed = useRef<string | null>(null);
  /** The last tap on a text with a finger or pen: a second one on it soon after writes in it, as a double-click does. */
  const lastTap = useRef<{ id: string; at: number } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  /** The field a text is written in, while one is. */
  const field = useRef<HTMLTextAreaElement>(null);
  /** The press going on ended the writing: its click does nothing more, so the text stays picked to move, size or turn. */
  const leaving = useRef(false);
  const [panning, setPanning] = useState(false);
  // While dragging, the element changes here and is saved once on letting go.
  const [draft, setDraft] = useState<FaceElement | null>(null);
  const elements = draft ? page.elements.map((e) => (e.id === draft.id ? draft : e)) : page.elements;
  // The photo, the same: moved, sized and turned here, saved on letting go.
  const [photoDraft, setPhotoDraft] = useState<PhotoPlace | null>(null);
  // The pointer is held by the surface while an element is dragged, so the surface shows that drag's cursor.
  const [dragging, setDragging] = useState<string | null>(null);
  const shape = usePhotoShape(page.image);
  const photo = page.image ? (photoDraft ?? page.photo ?? (face ? coveringPhoto(artFrame(face), shape) : PHOTO_COVER)) : null;
  // One cut to its page's shape from before is cropped from its whole picture.
  const uncut = cropping && photo && face && active === PHOTO_ID ? uncutPhoto(photo, artFrame(face), shape) : null;
  const cropped = uncut && isUncut(uncut) ? uncut : null;
  /** The photo beside the page's own that is being cropped, if it is one. */
  const croppedEl = cropping ? elements.find((e) => e.kind === "photo" && e.id === active) : undefined;
  const inCrop = !!cropped || !!croppedEl;

  const local = (e: React.PointerEvent | React.MouseEvent): Vec2 => cssPoint(svg.current!, e);
  /** Pointer position in the selected page's upright frame (mm). */
  const toFrame = (e: React.PointerEvent): Vec2 => apply(invert(frame!), local(e));

  const startDrag = (e: React.PointerEvent, el: FaceElement, mode: DragMode, grip: Grip = CORNER) => {
    e.stopPropagation();
    pressed.current = el.id;
    if (mode !== "crop") onActive(el.id);
    if (e.button !== 0 || editing === el.id) return;
    holdGlide();
    drag.current = { mode, grip, start: toFrame(e), from: el };
    setDragging(dragCursor(mode, frameTurn + el.rotate, grip));
    svg.current!.setPointerCapture(e.pointerId);
  };

  const startPhotoDrag = (e: React.PointerEvent, place: PhotoPlace, mode: DragMode, grip: Grip = CORNER) => {
    // Out of a text being written, a press on the photo is one on the page behind it.
    if (leaving.current) return;
    e.stopPropagation();
    pressed.current = PHOTO_ID;
    if (mode !== "crop") onActive(PHOTO_ID);
    if (e.button !== 0) return;
    holdGlide();
    drag.current = { mode, grip, start: toFrame(e), from: place, photo: true };
    setDragging(dragCursor(mode, frameTurn + place.rotate, grip));
    svg.current!.setPointerCapture(e.pointerId);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    pressed.current = null;
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
    holdGlide();
    pointers.current.set(e.pointerId, local(e));
    if (pointers.current.size === 1) {
      pressStart.current = local(e);
      moved.current = false;
    } else {
      moved.current = true; // a second finger: this is a pinch, not a tap
      turnRaw.current = camRef.current.r;
      setPanning(true);
    }
  };

  /** `at` moved as far as the pointer went from `from` to `to`, settling on the middle of its page when near it. */
  const movedTo = <T extends { x: number; y: number }>(at: T, from: Vec2, to: Vec2, free: boolean): T => {
    // The page's frame has its middle at 0, 0.
    const [x, y] = snapMiddle([at.x + to[0] - from[0], at.y + to[1] - from[1]], [0, 0], MIDDLE_SNAP / camRef.current.s, free);
    return { ...at, x, y };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d && "photo" in d) {
      const p = toFrame(e);
      // Sized or stretched, one cut to its page's shape from before gets the rest of its picture back.
      const at = d.mode === "move" || d.mode === "turn" || !face ? d.from : uncutPhoto(d.from, artFrame(face), shape);
      if (d.mode === "crop") {
        if (face) setPhotoDraft(d.grip[0] || d.grip[1] ? pullCrop(at, artFrame(face), d.grip, d.start, p) : slideCrop(at, artFrame(face), d.start, p));
      } else if (d.mode === "resize" && face) setPhotoDraft(resizePhoto(at, artFrame(face), d.grip, d.start, p));
      else if ((d.mode === "width" || d.mode === "height") && face) setPhotoDraft(stretchPhoto(at, artFrame(face), d.grip, p));
      else if (d.mode === "turn") setPhotoDraft(rotateText(at, p, freeHand(e)));
      else setPhotoDraft(movedTo(at, d.start, p, freeHand(e)));
      return;
    }
    if (d) {
      const p = toFrame(e);
      const el = d.from;
      if (d.mode === "crop") {
        if (el.kind === "photo") setDraft(cropPhoto(el, d.grip, d.start, p));
      } else if (d.mode === "resize") setDraft(resizeElement(el, d.grip, d.start, p));
      else if ((d.mode === "width" || d.mode === "height") && el.kind !== "text") setDraft(stretchElement(el, d.grip, p));
      else if (d.mode === "turn") setDraft(rotateText(el, p, freeHand(e)));
      else setDraft(movedTo(el, d.start, p, freeHand(e)));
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
      const angle = (p: Vec2, q: Vec2) => (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
      turnRaw.current += wrap(angle(a, b) - angle(a0, b0));
      setCam(panBy(camRef.current, [mid[0] - mid0[0], mid[1] - mid0[1]]));
      zoomBy(ratio, mid);
      turnTo(snapTurn(turnRaw.current), mid);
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
    follow.current = null;
    setCam(panBy(camRef.current, [now[0] - before[0], now[1] - before[1]]));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) {
      setPanning(false);
      resumeGlide();
    }
    // Touch screens send no double-click: two taps on the same text, close together, write in it.
    const tapped = pressed.current;
    if (e.pointerType !== "mouse" && tapped && !draft && elements.some((x) => x.id === tapped && hasWords(x))) {
      const last = lastTap.current;
      if (last && last.id === tapped && e.timeStamp - last.at < DOUBLE_TAP) {
        lastTap.current = null;
        setEditing(tapped);
      } else lastTap.current = { id: tapped, at: e.timeStamp };
    }
    drag.current = null;
    setDragging(null);
    if (photoDraft) {
      setPhotoDraft(null);
      onChange({ ...page, photo: photoDraft });
    }
    if (!draft) return;
    setDraft(null);
    onChange({ ...page, elements: page.elements.map((e) => (e.id === draft.id ? draft : e)) });
  };

  /** New words for a text or a text sticker. */
  const rewrite = (id: string, text: string, group?: string) =>
    onChange({ ...page, elements: page.elements.map((e) => (e.id === id && hasWords(e) ? { ...e, text } : e)) }, group);
  const finishEditing = () => {
    const el = elements.find((e) => e.id === editing);
    setEditing(null);
    if (el?.kind === "text" && !el.text.trim()) {
      onChange({ ...page, elements: elements.filter((e) => e !== el) });
      onActive(null);
    }
  };

  /** Ends the writing by a press out of it. */
  const leaveField = () => {
    leaving.current = true;
    pressed.current = null;
    field.current?.blur();
  };
  /** The field reaches past the text's dashed frame, for letters to come: a press there is out of the text too. */
  const onFieldDown = (e: React.PointerEvent) => {
    if (!editingEl || !frame || e.button !== 0) return;
    const [x, y] = apply(invert(frame), local(e));
    const t = (-editingEl.rotate * Math.PI) / 180;
    const [dx, dy] = [x - editingEl.x, y - editingEl.y];
    const { w: bw, h: bh } = elementBox(editingEl);
    const near = FRAME_SLOP / cam.s;
    const inside =
      Math.abs(dx * Math.cos(t) - dy * Math.sin(t)) <= bw / 2 + near && Math.abs(dx * Math.sin(t) + dy * Math.cos(t)) <= bh / 2 + near;
    if (!inside) leaveField();
  };

  // The text being written shows in the field, not twice.
  const shown: Design = selected
    ? {
        ...design,
        [selected]: tryOn({
          ...page,
          ...(photo && { photo }),
          // A text sticker being written in keeps its outline; only its words go to the field.
          elements: elements.flatMap((e) => (e.id !== editing ? [e] : e.kind === "label" ? [{ ...e, text: "" }] : [])),
        }),
      }
    : design;
  const pageOf = (target: EventTarget) => (target as Element).closest?.("[data-face]")?.getAttribute("data-face") ?? null;
  /** Element handles keep one size on screen, whatever the zoom. */
  const handle = HANDLE_PX / cam.s;
  /** The page with a colour being tried out, for the words in the field. */
  const worn = tryOn(page);
  const editingEl = frame ? elements.find((e) => e.id === editing) : undefined;
  // A text sticker's words are written at the size they are fitted to, refitted with every letter.
  const writing: TextElement | null =
    editingEl?.kind === "text" ? editingEl : editingEl?.kind === "label" ? labelText(editingEl) : null;
  const { under, over } = layersAround({ elements });
  const elementBoxOf = (el: FaceElement) => (
    <ElementBox
      key={el.id}
      at={el}
      size={elementBox(el)}
      label={
        el.kind === "text"
          ? `Text: ${el.text}`
          : el.kind === "label"
            ? `Text sticker: ${labelOf(el.label).name}${el.text.trim() ? `, ${el.text}` : ""}`
            : el.kind === "shape"
              ? `Shape: ${shapeOf(el.shape).name}`
              : el.kind === "photo"
                ? "Photo"
                : `Sticker: ${stickerOf(el.sticker).name}`
      }
      picked={el.id === active}
      onDrag={(e) => startDrag(e, el, "move")}
    />
  );
  const whole = inRoom((vw, vh) => fitNet(net, vw, vh), size, room);
  const lo = whole.s * MIN_ZOOM;

  return (
    <div ref={box} className={`overflow-hidden ${className}`}>
      <svg
        ref={svg}
        role="application"
        aria-label="Net, zoomable"
        aria-roledescription="zoomable net"
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        onPointerDownCapture={() => {
          leaving.current = false;
          if (editing) leaveField();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={(e) => {
          if (leaving.current) {
            leaving.current = false;
            e.stopPropagation();
            return;
          }
          // While cropping, a click anywhere but on the frame ends that, and picks nothing else.
          if (!cropping || moved.current || pressed.current) return;
          e.stopPropagation();
          onCropped?.();
        }}
        onClick={(e) => {
          // Pages pick themselves (see NetSvg); the paper around them picks nothing.
          if (moved.current || pressed.current || pageOf(e.target)) return;
          onSelect(null);
          onActive(null);
        }}
        onDoubleClick={(e) => {
          // A text is written in on a double-click; a sticker or the photo has no words to write.
          if (pressed.current) return elements.some((x) => x.id === pressed.current && hasWords(x)) && setEditing(pressed.current);
          const id = pageOf(e.target);
          const f = id ? net.faces.find((x) => x.id === id)! : null;
          if (f) glideTo(pageFit(f, size), f);
          else glideTo(netFit(size), "net");
        }}
        style={dragging ? { cursor: dragging } : undefined}
        className={`absolute inset-0 block size-full touch-none select-none ${panning ? "cursor-grabbing" : "cursor-grab"}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <g transform={`matrix(${view.join(" ")})`}>
          <NetSvg
            net={net}
            design={shown}
            idPrefix="design-net"
            selected={selected}
            onSelect={(id) => {
              if (moved.current) return;
              // With a page picked, the others lie veiled around it: a click there is a click out, and lets the page go.
              if (selected && id !== selected) {
                onSelect(null);
                onActive(null);
                return;
              }
              onSelect(id);
            }}
            nested
          />
        </g>
        {frame && (
          <g data-page-frame transform={`matrix(${frame.join(" ")})`}>
            {/* In the order they lie in, so the one on top is there to pick. */}
            {!inCrop && under.map(elementBoxOf)}
            {photo && face && !inCrop && (
              <ElementBox
                at={photo}
                size={photoBox(photo, artFrame(face))}
                label="Photo"
                picked={active === PHOTO_ID}
                onDrag={(e) => startPhotoDrag(e, photo, "move")}
              />
            )}
            {!inCrop && over.map(elementBoxOf)}
            {/* The picked one's handles lie over everything, so nothing put on it takes their press. */}
            {cropped && face && page.image && (
              <CropFrame
                src={page.image}
                place={cropped}
                whole={wholePicture(cropped, artFrame(face))}
                size={photoBox(cropped, artFrame(face))}
                handle={handle}
                turn={frameTurn + cropped.rotate}
                onDrag={(e, grip) => startPhotoDrag(e, cropped, "crop", grip)}
              />
            )}
            {croppedEl?.kind === "photo" && (
              <CropFrame
                src={croppedEl.image}
                place={placeOfPhoto(croppedEl)}
                whole={wholePicture(placeOfPhoto(croppedEl), croppedEl)}
                size={croppedEl}
                handle={handle}
                turn={frameTurn + croppedEl.rotate}
                onDrag={(e, grip) => startDrag(e, croppedEl, "crop", grip)}
              />
            )}
            {photo && face && active === PHOTO_ID && !cropped && (
              <BoxHandles
                at={photo}
                size={photoBox(photo, artFrame(face))}
                what="photo"
                stretch
                handle={handle}
                onDrag={(e, mode, grip) => startPhotoDrag(e, photo, mode, grip)}
                turn={frameTurn + photo.rotate}
              />
            )}
            {elements
              .filter((el) => el.id === active && el.id !== editing && el !== croppedEl)
              .map((el) => (
                <BoxHandles
                  key={el.id}
                  at={el}
                  size={elementBox(el)}
                  what={el.kind === "label" ? "text sticker" : isLine(el) ? "line" : el.kind}
                  line={isLine(el)}
                  stretch={el.kind !== "text"}
                  handle={handle}
                  onDrag={(e, mode, grip) => startDrag(e, el, mode, grip)}
                  turn={frameTurn + el.rotate}
                />
              ))}
          </g>
        )}
      </svg>

      {/* The text being written: plain HTML at screen size over the page, so the caret is a normal hairline at any zoom. */}
      {writing && frame && <TextField el={writing} value={editingEl?.kind === "label" ? editingEl.text : undefined} ink={worn.elements.filter(hasWords).find((e) => e.id === writing.id)?.color ?? pageInk(worn)} frame={frame} onText={(text) => rewrite(writing.id, text, `write:${writing.id}`)} onDown={onFieldDown} onDone={finishEditing} ref={field} />}

      {controls &&
        createPortal(
          <ViewControls
            percent={(cam.s / whole.s) * 100}
            canZoomOut={cam.s > lo * 1.001}
            onZoom={(f) => zoomBy(f)}
            onFit={() => glideTo(netFit(size), "net")}
            fitLabel="Whole net"
            onQuarter={() => {
              const c = camRef.current;
              const to = nextQuarter(c.r);
              keepTurn(to);
              glideTo(zoomAbout(c, c.s, to, [w / 2, h / 2], w, h));
            }}
            onDialStart={() => (dialFrom.current = camRef.current.r)}
            onDial={(dx, free) => turnTo(snapTurn(dialFrom.current + dx * DIAL, free))}
          />,
          controls,
        )}
    </div>
  );
}

const isLine = (el: FaceElement) => el.kind === "shape" && !!shapeOf(el.shape).open;

/** The sides and corners of a box that can be pulled, besides the handles that show. */
const SIDES: Grip[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** A two-headed arrow across: wider or narrower. */
const ACROSS_ARROW = <path d="M-4.5 0H4.5M-2.3 -2.2L-4.5 0L-2.3 2.2M2.3 -2.2L4.5 0L2.3 2.2" />;
const CORNERS: Grip[] = [[1, 1], [-1, -1], [1, -1], [-1, 1]];

/** The hit area and frame of one element or the photo, in the page's frame. */
function ElementBox({
  at,
  size: { w, h },
  label,
  picked,
  onDrag,
}: {
  at: { x: number; y: number; rotate: number };
  /** The box, unturned, centred on `at`. */
  size: { w: number; h: number };
  label: string;
  picked: boolean;
  onDrag: (e: React.PointerEvent) => void;
}) {
  return (
    <g
      role="button"
      aria-label={label}
      aria-pressed={picked}
      transform={`translate(${at.x} ${at.y}) rotate(${at.rotate})`}
      className="cursor-move outline-none"
      onPointerDown={onDrag}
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
    </g>
  );
}

/** What the picked element or photo is sized, stretched and turned by, in the page's frame. */
function BoxHandles({
  at,
  size: { w, h },
  what,
  handle,
  onDrag,
  turn,
  stretch = false,
  line = false,
}: {
  at: { x: number; y: number; rotate: number };
  /** The box, unturned, centred on `at`. */
  size: { w: number; h: number };
  /** Names the handles: "Turn text", "Resize photo". */
  what: string;
  handle: number;
  onDrag: (e: React.PointerEvent, mode: DragMode, grip?: Grip) => void;
  /** How far the box is turned on screen, in degrees: its sizing cursors turn with it. */
  turn: number;
  /** Handles on its right and bottom sides too, to make it wider or taller alone. */
  stretch?: boolean;
  /** A line: a handle at either end to pull it longer or shorter, and none to size it or make it taller. */
  line?: boolean;
}) {
  return (
    <g transform={`translate(${at.x} ${at.y}) rotate(${at.rotate})`}>
      {/* Every side and corner can be pulled, the opposite one staying put; only the cursor shows where. */}
      {stretch &&
        !line &&
        SIDES.map((grip) => {
          const across = grip[0] !== 0;
          const mode = across ? "width" : "height";
          return (
            <rect
              key={grip.join(" ")}
              data-grip={grip.join(" ")}
              x={across ? (grip[0] * w) / 2 - handle / 2 : -w / 2}
              y={across ? -h / 2 : (grip[1] * h) / 2 - handle / 2}
              width={across ? handle : w}
              height={across ? h : handle}
              fill="transparent"
              style={{ cursor: dragCursor(mode, turn, grip) }}
              onPointerDown={(e) => onDrag(e, mode, grip)}
            />
          );
        })}
      {(line ? [] : CORNERS).map((grip) => (
        <rect
          key={grip.join(" ")}
          data-grip={grip.join(" ")}
          x={(grip[0] * w) / 2 - handle / 2}
          y={(grip[1] * h) / 2 - handle / 2}
          width={handle}
          height={handle}
          fill="transparent"
          style={{ cursor: dragCursor("resize", turn, grip) }}
          onPointerDown={(e) => onDrag(e, "resize", grip)}
        />
      ))}
      <line y1={-h / 2} y2={-h / 2 - handle * 2} stroke="#6A83A3" strokeWidth={LINE} vectorEffect="non-scaling-stroke" />
      <Handle label={`Turn ${what}`} tip={`Turn ${what} · Ctrl for no snap`} cx={0} cy={-h / 2 - handle * 3} r={handle} cursor={dragCursor("turn", turn)} onDrag={(e) => onDrag(e, "turn")}>
        {/* A circling arrow, its head at the lower right: turn */}
        <g transform="rotate(-135)">
          <path d="M0 -4.5A4.5 4.5 0 1 1 -4.5 0" />
          <path d="M-6.8 0.6L-4.5 -1.8L-2.2 0.6" />
        </g>
      </Handle>
      {line &&
        ([1, -1] as const).map((end) => (
          <Handle key={end} label={`${end > 0 ? "Right" : "Left"} end of line`} tip="Length" cx={(end * w) / 2} cy={0} r={handle * 0.8} cursor={dragCursor("width", turn, [end, 0])} onDrag={(e) => onDrag(e, "width", [end, 0])}>
            {ACROSS_ARROW}
          </Handle>
        ))}
      {!line && (
        <Handle label={`Resize ${what}`} cx={w / 2} cy={h / 2} r={handle} cursor={dragCursor("resize", turn, CORNER)} onDrag={(e) => onDrag(e, "resize", CORNER)}>
          {/* A two-headed arrow along the corner: size */}
          <path d="M-3.8 -3.8L3.8 3.8" />
          <path d="M-3.8 0V-3.8H0M3.8 0V3.8H0" />
        </Handle>
      )}
      {stretch && !line && (
        <>
          <Handle label={`Width of ${what}`} cx={w / 2} cy={0} r={handle * 0.8} cursor={dragCursor("width", turn, [1, 0])} onDrag={(e) => onDrag(e, "width", [1, 0])}>
            {ACROSS_ARROW}
          </Handle>
          <Handle label={`Height of ${what}`} cx={0} cy={h / 2} r={handle * 0.8} cursor={dragCursor("height", turn, [0, 1])} onDrag={(e) => onDrag(e, "height", [0, 1])}>
            <path d="M0 -4.5V4.5M-2.2 -2.3L0 -4.5L2.2 -2.3M-2.2 2.3L0 4.5L2.2 2.3" />
          </Handle>
        </>
      )}
    </g>
  );
}

const SIDE_NAME = { "1 0": "right", "-1 0": "left", "0 1": "bottom", "0 -1": "top", "1 1": "bottom right", "-1 -1": "top left", "1 -1": "top right", "-1 1": "bottom left" } as Record<string, string>;

/**
 * The frame a photo is cropped with, in the page's frame: the whole picture, veiled where it is
 * cut off, and the frame around what stays, pulled by its sides and corners or dragged as a whole.
 */
function CropFrame({
  src,
  place,
  whole,
  size: { w, h },
  handle,
  turn,
  onDrag,
}: {
  src: string;
  place: PhotoPlace;
  /** The whole picture's box, what is cut off too. */
  whole: { x: number; y: number; rotate: number; w: number; h: number };
  /** The frame, unturned, centred on `place`. */
  size: { w: number; h: number };
  handle: number;
  /** How far the photo is turned on screen, in degrees. */
  turn: number;
  onDrag: (e: React.PointerEvent, grip: Grip) => void;
}) {
  const rect = (rw: number, rh: number) => `M${-rw / 2} ${-rh / 2}h${rw}v${rh}h${-rw}z`;
  // Marks and grips stay clear of each other on a small frame.
  const arm = Math.min(handle * 1.3, w / 4, h / 4);
  const inX = Math.min(handle, w / 4);
  const inY = Math.min(handle, h / 4);
  const marks = [
    ...CORNERS.map(([gx, gy]) => `M${(gx * w) / 2} ${(gy * h) / 2 - gy * arm}V${(gy * h) / 2}H${(gx * w) / 2 - gx * arm}`),
    ...SIDES.map(([gx, gy]) => (gx ? `M${(gx * w) / 2} ${-arm / 2}V${arm / 2}` : `M${-arm / 2} ${(gy * h) / 2}H${arm / 2}`)),
  ].join("");
  return (
    <g data-crop>
      <g pointerEvents="none">
        <PhotoArt src={src} at={{ x: whole.x, y: whole.y, rotate: whole.rotate, flipX: place.flipX, flipY: place.flipY, wide: 1 }} size={whole} />
        <path transform={`translate(${whole.x} ${whole.y}) rotate(${whole.rotate})`} d={rect(whole.w, whole.h)} fill="#F8F4EF" opacity={0.68} />
        <PhotoArt src={src} at={place} size={{ w, h }} />
      </g>
      <g transform={`translate(${place.x} ${place.y}) rotate(${place.rotate})`}>
        <path
          role="button"
          aria-label="Crop frame"
          d={rect(w, h)}
          fill="transparent"
          stroke="#6A83A3"
          strokeWidth={LINE}
          vectorEffect="non-scaling-stroke"
          style={{ cursor: dragCursor("crop", turn, [0, 0]) }}
          onPointerDown={(e) => onDrag(e, [0, 0])}
        />
        {/* Corner brackets and a bar on each side, white behind so they show on any picture. */}
        {[["#FFFFFF", 7], ["#6A83A3", 4]].map(([stroke, width]) => (
          <path key={stroke} d={marks} fill="none" stroke={stroke as string} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" pointerEvents="none" />
        ))}
        {[...SIDES, ...CORNERS].map((grip) => {
          const [gx, gy] = grip;
          // Along a side all of it can be pulled; the corners, drawn after, take its ends.
          const [x0, x1] = gx ? [(gx * w) / 2 - gx * inX, (gx * w) / 2 + gx * handle] : [-w / 2, w / 2];
          const [y0, y1] = gy ? [(gy * h) / 2 - gy * inY, (gy * h) / 2 + gy * handle] : [-h / 2, h / 2];
          return (
            <rect
              key={grip.join(" ")}
              role="button"
              aria-label={`Crop ${SIDE_NAME[grip.join(" ")]}`}
              x={Math.min(x0, x1)}
              y={Math.min(y0, y1)}
              width={Math.abs(x1 - x0)}
              height={Math.abs(y1 - y0)}
              fill="transparent"
              style={{ cursor: dragCursor("crop", turn, grip) }}
              onPointerDown={(e) => onDrag(e, grip)}
            />
          );
        })}
      </g>
    </g>
  );
}

function Handle({
  label,
  tip = label,
  onDrag,
  cursor,
  cx,
  cy,
  r,
  children,
}: {
  label: string;
  /** What its tooltip says; its label where left out. */
  tip?: string;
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
      data-tip={tip}
      transform={`translate(${cx} ${cy}) scale(${r / HANDLE_PX})`}
      style={{ cursor }}
      onPointerDown={onDrag}
    >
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
  value,
  ink,
  frame,
  onText,
  onDown,
  onDone,
  ref,
}: {
  el: TextElement;
  /** The colour the words are written in on the page. */
  ink: string;
  /** The words to write in, when they differ from `el`'s: a text sticker's, before they are broken into lines to fit. */
  value?: string;
  /** The selected page's frame (mm) to screen (px). */
  frame: Matrix;
  onText: (text: string) => void;
  onDown: (e: React.PointerEvent) => void;
  onDone: () => void;
  ref: Ref<HTMLTextAreaElement>;
}) {
  const { w, h } = textBox(el);
  const s = Math.hypot(frame[0], frame[1]);
  const turn = (Math.atan2(frame[1], frame[0]) * 180) / Math.PI + el.rotate;
  const [x, y] = apply(frame, [el.x, el.y]);
  // Safari on iOS zooms in on a field with type under 16 px and stays zoomed once the keyboard is gone,
  // leaving the page shifted. So the field is laid out at least 16 px and drawn back down to size.
  const k = Math.max(1, 16 / (el.size * s));
  const width = (w + el.size * 2) * s * k;
  const height = (h + el.size) * s * k;
  return (
    <textarea
      ref={ref}
      aria-label="Edit text"
      autoFocus
      value={value ?? el.text}
      onChange={(e) => onText(e.target.value)}
      onPointerDown={onDown}
      onBlur={onDone}
      onKeyDown={(e) => e.key === "Escape" && onDone()}
      className="absolute m-0 block resize-none overflow-hidden border-0 bg-transparent p-0 caret-dusk outline-none"
      style={{
        left: x - width / 2,
        top: y - (h / 2) * s * k,
        width,
        height,
        transformOrigin: `${width / 2}px ${(h / 2) * s * k}px`,
        transform: `rotate(${turn}deg) scale(${1 / k})`,
        color: ink,
        ["--mark" as string]: markFor(ink),
        fontSize: el.size * s * k,
        lineHeight: 1.2,
        fontFamily: fontOf(el).family,
        fontWeight: el.bold ? 700 : undefined,
        fontStyle: el.italic ? "italic" : undefined,
        textDecoration: el.underline ? "underline" : undefined,
        textAlign: el.align ?? "center",
        // Left and right line up with the box's edges, as on the page; the field is an em wider each side.
        paddingInline: el.align && el.align !== "center" ? el.size * s * k : 0,
        // The box around the text already shows where you write; the global focus ring would double it.
        outline: "none",
      }}
    />
  );
}
