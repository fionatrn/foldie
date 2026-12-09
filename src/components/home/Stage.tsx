"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const subscribe = (cb: () => void) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};

/**
 * Lays out children on a fixed W×H artboard (as drawn in Figma) and scales it
 * to fit the viewport, so the composition keeps its proportions everywhere.
 */
export function Stage({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const scale = useSyncExternalStore(
    subscribe,
    () => Math.min(window.innerWidth / width, window.innerHeight / height),
    () => 0,
  );
  return (
    <div
      className="absolute left-1/2 top-1/2 origin-center"
      style={{
        width,
        height,
        transform: `translate(-50%, -50%) scale(${scale || 1})`,
        visibility: scale ? "visible" : "hidden",
      }}
    >
      {children}
    </div>
  );
}
