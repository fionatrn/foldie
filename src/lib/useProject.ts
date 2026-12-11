"use client";

import { useRef, useState } from "react";
import { CUSTOM_NET_KEY, loadDesign, saveDesign, type Design } from "./design";
import { getSaved, savedId, savedToTemplate } from "./finish";
import type { NetTemplate } from "./net";
import { customToTemplate, exampleDesign, getTemplate, readCustomNet, type CustomNet } from "./templates";

/** Steps kept to undo; the oldest go first. */
const MAX_UNDO = 100;

export function loadCustomNet(): CustomNet | null {
  try {
    const raw = localStorage.getItem(CUSTOM_NET_KEY);
    return raw ? readCustomNet(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function loadNet(slug: string): NetTemplate | null {
  if (slug === "custom") {
    const custom = loadCustomNet();
    return custom ? customToTemplate(custom) : null;
  }
  const id = savedId(slug);
  if (id) {
    const saved = getSaved(id);
    return saved ? savedToTemplate(saved) : null;
  }
  return getTemplate(slug) ?? null;
}

/**
 * The net and the design the user is working on. Browser only (wrap in ClientOnly).
 * Every change is kept in localStorage straight away.
 */
export function useProject(slug: string) {
  const [net] = useState(() => loadNet(slug));
  const [design, setDesignState] = useState<Design>(
    () => (net && loadDesign(slug, net.faces)) || exampleDesign(slug),
  );
  const [storageOk, setStorageOk] = useState(true);
  /** Designs to go back to, oldest first, and ones undone that can come back, next first. */
  const past = useRef<Design[]>([]);
  const future = useRef<Design[]>([]);
  /** The run of changes the last one belonged to, if any (a text being written letter by letter). */
  const run = useRef<string | null>(null);

  const keep = (next: Design) => {
    setDesignState(next);
    setStorageOk(saveDesign(slug, next));
  };
  /**
   * Changes the design, as one step to undo. Changes in the same `group` one after another
   * (a text being written) make a single step together.
   */
  const setDesign = (next: Design, group?: string) => {
    if (!group || group !== run.current) past.current = [...past.current.slice(1 - MAX_UNDO), design];
    run.current = group ?? null;
    future.current = [];
    keep(next);
  };
  /** Goes one step back; hands back the design it went to, or null with nothing to undo. */
  const undo = () => {
    const prev = past.current.at(-1);
    if (!prev) return null;
    past.current = past.current.slice(0, -1);
    future.current = [design, ...future.current];
    run.current = null;
    keep(prev);
    return prev;
  };
  /** Brings back the step undone last; hands back the design it went to, or null with nothing to redo. */
  const redo = () => {
    const [next, ...rest] = future.current;
    if (!next) return null;
    future.current = rest;
    past.current = [...past.current, design];
    run.current = null;
    keep(next);
    return next;
  };
  const save = () => {
    const ok = saveDesign(slug, design);
    setStorageOk(ok);
    return ok;
  };

  return { net, design, setDesign, undo, redo, save, storageOk };
}
