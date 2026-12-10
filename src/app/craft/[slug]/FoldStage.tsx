"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FoldedSvg } from "@/components/net/FoldedSvg";
import type { Design } from "@/lib/design";
import type { NetTemplate } from "@/lib/net";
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

const START = { yaw: -32, pitch: 24, zoom: 1 };
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
/** Degrees the shape turns per pixel dragged sideways on the turn dial. */
const DIAL = 0.6;

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
const clampPitch = (p: number) => Math.max(-15, Math.min(85, p));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const reducedMotion = () =>
  typeof window === "undefined" || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The shape, folded as far as the slider says, filling the stage: drag to turn
 * it, wheel, pinch or the buttons to zoom, the turn dial to turn it a quarter
 * or freely. Clicking a side picks that page.
 */
export function FoldStage({ net, design, progress, selected, onSelect, onTurned, controls, className = "" }: Props) {
  const [view, setViewState] = useState(START);
  const viewRef = useRef(view);
  const setView = useCallback((next: typeof START) => {
    viewRef.current = next;
    setViewState(next);
  }, []);
  const glide = useRef<number | null>(null);
  const stopGlide = () => {
    if (glide.current !== null) cancelAnimationFrame(glide.current);
    glide.current = null;
  };
  const glideTo = (to: typeof START) => {
    stopGlide();
    const from = viewRef.current;
    if (reducedMotion() || typeof requestAnimationFrame === "undefined") return setView(to);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / 320);
      const k = easeOut(t);
      setView(
        t >= 1
          ? to
          : {
              yaw: from.yaw + (to.yaw - from.yaw) * k,
              pitch: from.pitch + (to.pitch - from.pitch) * k,
              zoom: from.zoom + (to.zoom - from.zoom) * k,
            },
      );
      glide.current = t >= 1 ? null : requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  };
  const zoomBy = useCallback(
    (factor: number) => {
      stopGlide();
      setView({ ...viewRef.current, zoom: clampZoom(viewRef.current.zoom * factor) });
    },
    [setView],
  );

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
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number; moved: boolean } | null>(null);
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const dialFrom = useRef(0);
  const [grabbing, setGrabbing] = useState(false);
  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };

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
          const v = viewRef.current;
          drag.current = { x: e.clientX, y: e.clientY, yaw: v.yaw, pitch: v.pitch, moved: false };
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
          // Minus: the yaw turns the shape the other way round on screen, so dragging left turns it left.
          setView({ ...viewRef.current, yaw: d.yaw - dx * 0.5, pitch: clampPitch(d.pitch + dy * 0.4) });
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
        <div className="grid size-full place-items-center" style={{ transform: `scale(${view.zoom})` }}>
          <FoldedSvg
            net={net}
            design={design}
            idPrefix="craft-3d"
            progress={progress}
            yaw={view.yaw}
            pitch={view.pitch}
            selected={selected}
            onSelect={onSelect}
            className="block size-full max-h-full max-w-full p-[6%]"
          />
        </div>
      </div>

      {controls &&
        createPortal(
          <ViewControls
            percent={view.zoom * 100}
            canZoomOut={view.zoom > MIN_ZOOM * 1.001}
            onZoom={zoomBy}
            onFit={() => glideTo(START)}
            fitLabel="Whole shape"
            onQuarter={() => {
              const v = viewRef.current;
              glideTo({ ...v, yaw: v.yaw - 90 });
            }}
            onDialStart={() => (dialFrom.current = viewRef.current.yaw)}
            onDial={(dx) => {
              stopGlide();
              setView({ ...viewRef.current, yaw: dialFrom.current - dx * DIAL });
            }}
          />,
          controls,
        )}
    </div>
  );
}
