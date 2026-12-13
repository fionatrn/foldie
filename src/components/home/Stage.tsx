"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * Lays out children on a fixed W×H artboard (as drawn in Figma) and scales it
 * to fit the box it sits in, so the composition keeps its proportions everywhere.
 * It measures that box, not the window: on an iPhone the window grows and shrinks as the browser bars
 * slide away while scrolling, and the composition swelled and shrank with it. Give the box a steady height (svh).
 * Where the box has no size of its own yet, the window stands in.
 * The scale is also handed down as --stage, so a child that must keep its real size can undo it.
 */
export function Stage({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const board = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const box = board.current?.parentElement;
    const fit = () => {
      const w = box?.clientWidth || window.innerWidth;
      const h = box?.clientHeight || window.innerHeight;
      setScale(Math.min(w / width, h / height));
    };
    fit();
    const watch = box && typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    if (box) watch?.observe(box);
    window.addEventListener("resize", fit);
    return () => {
      watch?.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [width, height]);
  return (
    <div
      ref={board}
      className="absolute left-1/2 top-1/2 origin-center"
      style={{
        width,
        height,
        transform: `translate(-50%, -50%) scale(${scale || 1})`,
        ["--stage" as string]: scale || 1,
        visibility: scale ? "visible" : "hidden",
      }}
    >
      {children}
    </div>
  );
}
