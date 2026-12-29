"use client";

import { useEffect, useRef, useState } from "react";
import type { Design } from "@/lib/design";
import { REST_PITCH, REST_YAW, type NetTemplate } from "@/lib/net";
import { FoldedSvg } from "./FoldedSvg";

type Props = {
  net: NetTemplate;
  design: Design;
  idPrefix: string;
  selected?: string | null;
  onSelect?: (faceId: string) => void;
  spin?: boolean;
  /** Start laid out flat rather than folded. */
  startFlat?: boolean;
  /** Accessible name for the turnable picture, e.g. "Cube, folded". */
  label?: string;
  className?: string;
  /** The colour of a side's inside, where it is not the usual pale grey. */
  backs?: Record<string, string>;
  /** Draw the folded shape's measures, in cm at this print scale. */
  measure?: number;
};

/** Folded preview you can drag to turn, with a slider that folds and unfolds the net. */
export function FoldViewer({ net, design, idPrefix, selected, onSelect, spin, startFlat, label, className, backs, measure }: Props) {
  const [yaw, setYaw] = useState(net.yaw ?? REST_YAW);
  const [pitch, setPitch] = useState(net.pitch ?? REST_PITCH);
  const [progress, setProgress] = useState(startFlat ? 0 : 1);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number; moved: boolean } | null>(null);
  const [spinning, setSpinning] = useState(!!spin);

  useEffect(() => {
    if (!spinning) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      setYaw((y) => y + (now - last) * 0.012);
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [spinning]);

  return (
    <div className={className}>
      <div
        role={label ? "img" : undefined}
        aria-label={label}
        className="relative aspect-square w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
          setSpinning(false);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
          // Minus: the yaw turns the shape the other way round on screen, so dragging left turns it left.
          setYaw(d.yaw - dx * 0.5);
          setPitch(Math.max(-15, Math.min(85, d.pitch + dy * 0.4)));
        }}
        onPointerUp={() => {
          setTimeout(() => (drag.current = null));
        }}
        onClickCapture={(e) => {
          if (drag.current?.moved) e.stopPropagation();
        }}
      >
        <FoldedSvg
          net={net}
          design={design}
          idPrefix={idPrefix}
          progress={progress}
          yaw={yaw}
          pitch={pitch}
          selected={selected}
          onSelect={onSelect}
          backs={backs}
          measure={measure}
          className="h-full w-full"
        />
      </div>
      <label className="mt-3 flex items-center gap-3 text-sm text-ink-soft">
        <span className="w-14 shrink-0">flat</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={progress}
          onChange={(e) => setProgress(Number(e.target.value))}
          className="foldie-range w-full"
          aria-label="Fold progress"
        />
        <span className="w-14 shrink-0 text-right">folded</span>
      </label>
    </div>
  );
}
