"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { photosHere, subscribePhotosHere } from "@/lib/photos";

/** Renders children only in the browser, for screens that live on what it keeps, once their photos can be read. */
export function ClientOnly({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const ready = useSyncExternalStore(subscribePhotosHere, photosHere, () => false);
  // Once shown they stay: a photo another tab puts in must not close the design being worked on here.
  const [shown, setShown] = useState(false);
  if (ready && !shown) setShown(true);
  return ready || shown ? children : fallback;
}
