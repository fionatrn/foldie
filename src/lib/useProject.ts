"use client";

import { useState } from "react";
import { CUSTOM_NET_KEY, loadDesign, saveDesign, type Design } from "./design";
import type { NetTemplate } from "./net";
import { customToTemplate, exampleDesign, getTemplate, type CustomNet } from "./templates";

export function loadCustomNet(): CustomNet | null {
  try {
    const raw = localStorage.getItem(CUSTOM_NET_KEY);
    return raw ? (JSON.parse(raw) as CustomNet) : null;
  } catch {
    return null;
  }
}

function loadNet(slug: string): NetTemplate | null {
  if (slug === "custom") {
    const custom = loadCustomNet();
    return custom ? customToTemplate(custom) : null;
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

  const setDesign = (next: Design) => {
    setDesignState(next);
    setStorageOk(saveDesign(slug, next));
  };
  const save = () => {
    const ok = saveDesign(slug, design);
    setStorageOk(ok);
    return ok;
  };

  return { net, design, setDesign, save, storageOk };
}
