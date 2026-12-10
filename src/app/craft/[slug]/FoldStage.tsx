"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FoldedSvg, wholeShape, type Framing } from "@/components/net/FoldedSvg";
import { PAGE_ROOM } from "@/lib/camera";
import type { Design } from "@/lib/design";
import { foldTransforms, type NetTemplate, type Vec3 } from "@/lib/net";
import { facePage, pagePose, quatFromYawPitch, quatSlerp, SCREEN_RIGHT, SCREEN_UP, toCamera, turnOnScreen, type Quat } from "@/lib/orbit";
import { ViewControls } from "./ViewControls";

type Props = {
  net: NetTemplate;
  design: Design;
  /** 0 flat, 1 folded. */
  progress: number;
  selected: string | null;
  onSelect: (faceId: string) => void;
  /** The shape was turned by hand for the first time. */
  onTurned?: () => void;
  /** Where the zoom and turn buttons go; none while the shape is out of sight. */
  controls?: HTMLElement | null;
  className?: string;
};

/**
 * How the shape is shown: turned to `turn`, zoomed by `zoom`, and `focus` of
 * the way from the whole shape (0) to the picked page filling the view (1).
 */
type View = { turn: Quat; zoom: number; focus: number };

const START: View = { turn: quatFromYawPitch(-32, 24), zoom: 1, focus: 0 };
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
/** Degrees the shape turns per pixel dragged sideways on the turn dial. */
const DIAL = 0.6;

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const reducedMotion = () =>
  typeof window === "undefined" || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The shape, folded as far as the slider says, standing free on the page:
 * drag to turn it, wheel, pinch or the buttons to zoom, the turn dial to turn
 * it a quarter or freely. Picking a side turns it to face you, the right way
 * up, and zooms in on it, however far the shape is folded.
 */
export function FoldStage({ net, design, progress, selected, onSelect, onTurned, controls, className = "" }: Props) {
  const [view, setViewState] = useState(START);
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
      const t0 = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / ms);
        const k = easeOut(t);
        setView(
          t >= 1
            ? to
            : { turn: quatSlerp(from.turn, to.turn, k), zoom: lerp(from.zoom, to.zoom, k), focus: lerp(from.focus, to.focus, k) },
        );
        glide.current = t >= 1 ? null : requestAnimationFrame(step);
      };
      glide.current = requestAnimationFrame(step);
    },
    [setView],
  );
  const zoomBy = useCallback(
    (factor: number) => {
      stopGlide();
      setView({ ...viewRef.current, zoom: clampZoom(viewRef.current.zoom * factor) });
    },
    [setView],
  );

  // Picking a side, here or on the flat net: turn it to face the viewer, upright, and close in on it,
  // folded as far as the shape is now. The page picked when the shape first shows is left be.
  const progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  const focusOn = useCallback(
    (id: string) => {
      const face = net.faces.find((f) => f.id === id);
      if (!face) return;
      const { normal, up } = pagePose(face, foldTransforms(net, progressRef.current).get(id)!);
      setFocusId(id);
      glideTo({ turn: facePage(normal, up), zoom: 1, focus: 1 }, 520);
    },
    [net, glideTo],
  );
  const shown = useRef(selected);
  useEffect(() => {
    const prev = shown.current;
    shown.current = selected;
    if (selected && selected !== prev) focusOn(selected);
  }, [selected, focusOn]);

  const box = useRef<HTMLDivElement>(null);
  // The wheel needs a non-passive listener to keep the page itself from scrolling or zooming.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      zoomBy(Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.0015)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy]);

  const pointers = useRef(new Map<number, [number, number]>());
  const drag = useRef<{ x: number; y: number; turn: Quat; moved: boolean } | null>(null);
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const dialFrom = useRef<Quat>(START.turn);
  const [grabbing, setGrabbing] = useState(false);
  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };

  // What is in view: between the whole shape and the picked page, as `focus` says, then zoomed.
  const transforms = foldTransforms(net, progress);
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
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          stopGlide();
          pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
          if (pointers.current.size === 2) {
            for (const id of pointers.current.keys()) e.currentTarget.setPointerCapture?.(id);
            pinch.current = { dist: Math.max(1, distance()), zoom: viewRef.current.zoom };
            if (drag.current) drag.current.moved = true;
            return;
          }
          drag.current = { x: e.clientX, y: e.clientY, turn: viewRef.current.turn, moved: false };
          setGrabbing(true);
        }}
        onPointerMove={(e) => {
          if (!pointers.current.has(e.pointerId)) return;
          pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
          const p = pinch.current;
          if (p && pointers.current.size >= 2) {
            setView({ ...viewRef.current, zoom: clampZoom((p.zoom * distance()) / p.dist) });
            return;
          }
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (!d.moved && Math.abs(dx) + Math.abs(dy) <= 3) return;
          if (!d.moved) {
            // Captured only once it is a drag: a captured press would send its click here, not to the side pressed.
            e.currentTarget.setPointerCapture?.(e.pointerId);
            onTurned?.();
          }
          d.moved = true;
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
          if (drag.current?.moved) e.stopPropagation();
        }}
      >
        <FoldedSvg
          net={net}
          design={design}
          idPrefix="craft-3d"
          progress={progress}
          view={toCamera(view.turn)}
          frame={frame}
          selected={selected}
          onSelect={(id) => {
            onSelect(id);
            // Picked again after turning away: face it again.
            if (id === selected) focusOn(id);
          }}
          className="block size-full p-[6%]"
        />
      </div>

      {controls &&
        createPortal(
          <ViewControls
            percent={view.zoom * 100}
            canZoomOut={view.zoom > MIN_ZOOM * 1.001}
            onZoom={zoomBy}
            onFit={() => glideTo(START)}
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
