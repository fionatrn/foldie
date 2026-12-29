"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FoldedSvg, wholeShape, type Framing } from "@/components/net/FoldedSvg";
import { PAGE_ROOM } from "@/lib/camera";
import type { Design } from "@/lib/design";
import { REST_PITCH, REST_YAW, type NetTemplate, type Vec3 } from "@/lib/net";
import { stood } from "@/lib/pieces";
import { facePage, pagePose, quatFromYawPitch, quatSlerp, SCREEN_RIGHT, SCREEN_UP, toCamera, turnOnScreen, type Quat } from "@/lib/orbit";
import { ViewControls } from "./ViewControls";
import { cssBox, cssPoint, zoomOf } from "@/lib/zoom";

type Props = {
  net: NetTemplate;
  design: Design;
  /** 0 flat, 1 folded. */
  progress: number;
  selected: string | null;
  /** Degrees a page was last turned, clockwise from its own right way up: how it shows when it is picked. */
  turnOf: (faceId: string) => number;
  /** A side clicked, or null for a click beside the shape. */
  onSelect: (faceId: string | null) => void;
  /** A text or sticker on a side clicked: the side is picked first. */
  onPickElement?: (faceId: string, elementId: string) => void;
  /** The shape was turned by hand for the first time. */
  onTurned?: () => void;
  /** Where the zoom and turn buttons go; none while the shape is out of sight. */
  controls?: HTMLElement | null;
  /** Each new value turns the whole shape back to how it first stood, the picked page or not. */
  overview?: number;
  className?: string;
};

/**
 * How the shape is shown: turned to `turn`, zoomed by `zoom`, `focus` of the
 * way from the whole shape (0) to the picked page filling the view (1), and
 * moved `pan` pixels across the screen.
 */
type View = { turn: Quat; zoom: number; focus: number; pan: Vec2 };
type Vec2 = [number, number];

/** How the shape of `net` first stands: whole, turned as it is shown everywhere. */
const startOf = (net: NetTemplate): View => ({ turn: quatFromYawPitch(net.yaw ?? REST_YAW, net.pitch ?? REST_PITCH), zoom: 1, focus: 0, pan: [0, 0] });
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
/** Degrees the shape turns per pixel dragged sideways on the turn dial. */
const DIAL = 0.6;

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Keep a pointer's moves coming here; a pointer that has already gone (a cancelled touch) is left be. */
const capture = (el: Element, pointerId: number) => {
  try {
    el.setPointerCapture?.(pointerId);
  } catch {
    // No such pointer any more: nothing to keep.
  }
};

const reducedMotion = () =>
  typeof window === "undefined" || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The shape, folded as far as the slider says, standing free on the page:
 * drag to turn it, wheel, pinch or the buttons to zoom, the turn dial to turn
 * it a quarter or freely. Picking a side turns it to face you, the right way
 * up, and zooms in on it, however far the shape is folded.
 */
export function FoldStage({ net, design, progress, selected, turnOf, onSelect, onPickElement, onTurned, controls, overview = 0, className = "" }: Props) {
  const [view, setViewState] = useState(() => startOf(net));
  const viewRef = useRef(view);
  const setView = useCallback((next: View) => {
    viewRef.current = next;
    setViewState(next);
  }, []);
  /** The page the view closes in on (when `focus` is above 0). */
  const [focusId, setFocusId] = useState<string | null>(null);

  const glide = useRef<number | null>(null);
  const stopGlide = () => {
    if (glide.current !== null) cancelAnimationFrame(glide.current);
    glide.current = null;
  };
  const glideTo = useCallback(
    (to: View, ms = 420) => {
      stopGlide();
      const from = viewRef.current;
      if (reducedMotion() || typeof requestAnimationFrame === "undefined") return setView(to);
      // The glide starts on its first frame: a frame's time need not count from where performance.now() does.
      let t0: number | null = null;
      const step = (now: number) => {
        t0 ??= now;
        const t = Math.min(1, (now - t0) / ms);
        const k = easeOut(t);
        setView(
          t >= 1
            ? to
            : {
                turn: quatSlerp(from.turn, to.turn, k),
                zoom: lerp(from.zoom, to.zoom, k),
                focus: lerp(from.focus, to.focus, k),
                pan: [lerp(from.pan[0], to.pan[0], k), lerp(from.pan[1], to.pan[1], k)],
              },
        );
        glide.current = t >= 1 ? null : requestAnimationFrame(step);
      };
      glide.current = requestAnimationFrame(step);
    },
    [setView],
  );
  /** Zoom by `factor` about a screen point (px from the middle of the stage; the middle by default), keeping it in place. */
  const zoomBy = useCallback(
    (factor: number, at: Vec2 = [0, 0]) => {
      stopGlide();
      const v = viewRef.current;
      const zoom = clampZoom(v.zoom * factor);
      const k = zoom / v.zoom;
      setView({ ...v, zoom, pan: [at[0] - (at[0] - v.pan[0]) * k, at[1] - (at[1] - v.pan[1]) * k] });
    },
    [setView],
  );
  const panBy = useCallback(
    (dx: number, dy: number) => {
      stopGlide();
      const v = viewRef.current;
      setView({ ...v, pan: [v.pan[0] + dx, v.pan[1] + dy] });
    },
    [setView],
  );

  // Picking a side, here or on the flat net: turn it to face the viewer, the way round it was last turned, and close in on it,
  // folded as far as the shape is now. The page picked when the shape first shows is left be.
  const progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  const focusOn = useCallback(
    (id: string) => {
      const face = net.faces.find((f) => f.id === id);
      if (!face) return;
      const { normal, up } = pagePose(face, stood(net, progressRef.current).get(id)!, turnOf(id));
      setFocusId(id);
      glideTo({ turn: facePage(normal, up), zoom: 1, focus: 1, pan: [0, 0] }, 520);
    },
    [net, turnOf, glideTo],
  );
  const shown = useRef(selected);
  useEffect(() => {
    const prev = shown.current;
    shown.current = selected;
    if (selected && selected !== prev) focusOn(selected);
  }, [selected, focusOn]);

  const asked = useRef(overview);
  useEffect(() => {
    if (overview === asked.current) return;
    asked.current = overview;
    glideTo(startOf(net), 520);
  }, [overview, net, glideTo]);

  const box = useRef<HTMLDivElement>(null);
  /** A pointer's place, px from the middle of the stage. */
  const local = (e: { clientX: number; clientY: number }): Vec2 => {
    const r = cssBox(box.current!);
    const [x, y] = cssPoint(box.current!, e);
    return [x - r.width / 2, y - r.height / 2];
  };
  // The wheel needs a non-passive listener to keep the page itself from scrolling or zooming.
  // As on the flat net: a trackpad's two fingers move the shape, a pinch (or ctrl + wheel) and a mouse wheel zoom.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let lastTrackpad = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (e.ctrlKey) return zoomBy(Math.exp(-dy * 0.01), local(e));
      // A mouse wheel moves in big single steps; a trackpad in a stream of small ones, often sideways too.
      const wheel = e.deltaMode !== 0 || (dx === 0 && Math.abs(dy) >= 50 && e.timeStamp - lastTrackpad > 400);
      if (wheel) return zoomBy(Math.exp(-dy * 0.0015), local(e));
      lastTrackpad = e.timeStamp;
      panBy(-dx, -dy);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy, panBy]);

  const pointers = useRef(new Map<number, [number, number]>());
  /** A press on the shape: it turns it, or with Shift, the middle or the right button, moves it. */
  const drag = useRef<{ x: number; y: number; turn: Quat; pan: Vec2; move: boolean; moved: boolean } | null>(null);
  /** Two fingers: they zoom and move it together. */
  const pinch = useRef<{ dist: number; mid: Vec2 } | null>(null);
  const dialFrom = useRef<Quat>(view.turn);
  const [grabbing, setGrabbing] = useState(false);
  /** The click going on landed on a side of the shape. */
  const sidePicked = useRef(false);
  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  const middle = (): Vec2 => {
    const [a, b] = [...pointers.current.values()];
    return local({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 });
  };

  // What is in view: between the whole shape and the picked page, as `focus` says, then zoomed.
  const transforms = stood(net, progress);
  const whole = wholeShape(net, progress);
  const focusFace = focusId ? net.faces.find((f) => f.id === focusId) : undefined;
  let frame: Framing = whole;
  if (focusFace && view.focus > 0) {
    const page = pagePose(focusFace, transforms.get(focusFace.id)!);
    const k = view.focus;
    frame = {
      centre: whole.centre.map((v, i) => lerp(v, page.centre[i], k)) as Vec3,
      half: lerp(whole.half, (page.size * PAGE_ROOM) / 2, k),
    };
  }
  frame = { ...frame, half: frame.half / view.zoom };

  return (
    <div ref={box} className={className}>
      <div
        className={`absolute inset-0 touch-none select-none ${grabbing ? "cursor-grabbing" : "cursor-grab"}`}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button > 2) return;
          stopGlide();
          pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
          if (pointers.current.size === 2) {
            for (const id of pointers.current.keys()) capture(e.currentTarget, id);
            pinch.current = { dist: Math.max(1, distance()), mid: middle() };
            if (drag.current) drag.current.moved = true;
            return;
          }
          const v = viewRef.current;
          const move = e.shiftKey || e.button === 1 || e.button === 2;
          drag.current = { x: e.clientX, y: e.clientY, turn: v.turn, pan: v.pan, move, moved: false };
          setGrabbing(true);
        }}
        onPointerMove={(e) => {
          if (!pointers.current.has(e.pointerId)) return;
          pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
          const p = pinch.current;
          if (p && pointers.current.size >= 2) {
            const [dist, mid] = [Math.max(1, distance()), middle()];
            panBy(mid[0] - p.mid[0], mid[1] - p.mid[1]);
            zoomBy(dist / p.dist, mid);
            pinch.current = { dist, mid };
            return;
          }
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (!d.moved && Math.abs(dx) + Math.abs(dy) <= 3) return;
          if (!d.moved) {
            // Captured only once it is a drag: a captured press would send its click here, not to the side pressed.
            capture(e.currentTarget, e.pointerId);
            if (!d.move) onTurned?.();
          }
          d.moved = true;
          if (d.move) {
            // The pan is in the stage's own pixels; the pointer moves on screen.
            const z = zoomOf(e.currentTarget);
            setView({ ...viewRef.current, pan: [d.pan[0] + dx / z, d.pan[1] + dy / z] });
            return;
          }
          // The shape follows the hand: sideways turns it about the screen's up, up and down about its side.
          const turn = turnOnScreen(turnOnScreen(d.turn, SCREEN_UP, dx * 0.5), SCREEN_RIGHT, dy * 0.4);
          setView({ ...viewRef.current, turn });
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          if (pointers.current.size < 2) pinch.current = null;
          if (pointers.current.size) return;
          setGrabbing(false);
          // Cleared after the click that follows, so a drag does not pick the side it ends on.
          setTimeout(() => (drag.current = null));
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          pinch.current = null;
          drag.current = null;
          setGrabbing(false);
        }}
        onClickCapture={(e) => {
          sidePicked.current = false;
          if (drag.current?.moved) e.stopPropagation();
        }}
        onClick={() => {
          // A click beside the shape, not on a side of it: the page is let go.
          if (!sidePicked.current) onSelect(null);
        }}
      >
        <div className="size-full" style={{ transform: `translate(${view.pan[0]}px, ${view.pan[1]}px)` }}>
        <FoldedSvg
          net={net}
          design={design}
          idPrefix="design-3d"
          progress={progress}
          view={toCamera(view.turn)}
          frame={frame}
          selected={selected}
          onSelect={(id, elementId) => {
            sidePicked.current = true;
            onSelect(id);
            if (elementId) return onPickElement?.(id, elementId);
            // Picked again after turning away: face it again.
            if (id === selected) focusOn(id);
          }}
          className="block size-full p-[6%]"
        />
        </div>
      </div>

      {controls &&
        createPortal(
          <ViewControls
            percent={view.zoom * 100}
            canZoomOut={view.zoom > MIN_ZOOM * 1.001}
            onZoom={(f) => zoomBy(f)}
            onFit={() => glideTo(startOf(net))}
            fitLabel="Whole shape"
            onQuarter={() => glideTo({ ...viewRef.current, turn: turnOnScreen(viewRef.current.turn, SCREEN_UP, -90) })}
            onDialStart={() => (dialFrom.current = viewRef.current.turn)}
            onDial={(dx) => {
              stopGlide();
              setView({ ...viewRef.current, turn: turnOnScreen(dialFrom.current, SCREEN_UP, dx * DIAL) });
            }}
          />,
          controls,
        )}
    </div>
  );
}
