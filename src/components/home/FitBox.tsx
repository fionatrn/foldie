"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * Lays out children on a fixed W×H artboard and scales it to fit the box it is given
 * (never larger than drawn), centred: the stacked home art fills whatever height the screen leaves it.
 */
export function FitBox({ width, height, className = "", children }: { width: number; height: number; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / width, el.clientHeight / height));
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);
  return (
    <div ref={box} className={`relative ${className}`}>
      <div
        className="absolute left-1/2 top-1/2"
        style={{ width, height, transform: `translate(-50%, -50%) scale(${scale || 1})`, visibility: scale ? "visible" : "hidden" }}
      >
        {children}
      </div>
    </div>
  );
}
