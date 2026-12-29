"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { photosOpen, subscribePhotos } from "@/lib/photos";

/** Renders children only in the browser, for screens that live on what it keeps, once their photos can be read. */
export function ClientOnly({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const mounted = useSyncExternalStore(
    subscribePhotos,
    photosOpen,
    () => false,
  );
  return mounted ? children : fallback;
}
