"use client";

import { useCallback, useRef, useState } from "react";
import type { Design, PatternPicks } from "./design";
import { defaultName, getDesignInfo, loadDesignPages, loadPicks, loadTurns, newDesignId, storeDesign, storePicks, storeTurns, type DesignInfo, type PageTurns } from "./designs";
import { getSaved, savedId, savedToTemplate } from "./finish";
import type { NetTemplate } from "./net";
import { photosFit, photosKept, photosWaiting } from "./photos";
import { EXAMPLE_TURNS, exampleDesign, getTemplate } from "./templates";

/** Steps kept to undo; the oldest go first. */
const MAX_UNDO = 100;

/** The net of template `slug`, built in or the user's own; null where it is gone. */
export function loadNet(slug: string): NetTemplate | null {
  const id = savedId(slug);
  if (id) {
    const saved = getSaved(id);
    return saved ? savedToTemplate(saved) : null;
  }
  return getTemplate(slug) ?? null;
}

/** A design and its picks, as one step to undo. */
type Step = { design: Design; picks: PatternPicks };

/** Where a design is opened: one kept already, by its id, or a new one on a template. */
export type DesignAt = { id: string } | { template: string };

function open(at: DesignAt): { info: DesignInfo | null; template: string | null; net: NetTemplate | null } {
  if ("template" in at) return { info: null, template: at.template, net: loadNet(at.template) };
  const info = getDesignInfo(at.id);
  return { info, template: info?.template ?? null, net: info ? loadNet(info.template) : null };
}

/**
 * The net and the design the user is working on. Browser only (wrap in ClientOnly).
 * Every change is kept in the browser straight away. A new design is kept from its first
 * change on, under an id of its own, and the address moves to it without leaving the page.
 */
export function useDesign(at: DesignAt) {
  const [{ info, template, net }] = useState(() => open(at));
  const [id, setId] = useState<string | null>(info?.id ?? null);
  /** The id as kept, ahead of the next render: two quick changes to a new design make one design. */
  const kept = useRef(id);
  const [design, setDesignState] = useState<Design>(
    () => (info && net && loadDesignPages(info.id, net.faces)) || (template ? exampleDesign(template) : {}),
  );
  /** The colours last picked for each pattern, for the next page it is put on. */
  const [picks, setPicks] = useState<PatternPicks>(() => (info ? loadPicks(info.id) : {}));
  /** Which way round each page was last turned: how it is looked at, so no step to undo and nothing to draw anew. */
  const [turns] = useState<{ now: PageTurns }>(() => ({ now: info ? loadTurns(info.id) : (EXAMPLE_TURNS[template ?? ""] ?? {}) }));
  /** The name as written, blank while the field is cleared; kept as soon as it holds something. */
  const [name, setNameState] = useState(() => info?.name ?? (template ? defaultName(template) : ""));
  const [storageOk, setStorageOk] = useState(true);
  /** Designs to go back to with their picks, oldest first, and ones undone that can come back, next first. */
  const past = useRef<Step[]>([]);
  const future = useRef<Step[]>([]);
  /** The run of changes the last one belonged to, if any (a text being written letter by letter). */
  const run = useRef<string | null>(null);

  /** Keeps `next` and hands back the design's id; null where there is nothing to keep it on or storage is full. */
  const store = (next: Design, called = name, picked = picks): string | null => {
    if (!template) return null;
    const keepAs = kept.current ?? newDesignId();
    const ok = storeDesign(keepAs, template, next, called);
    // A new photo goes into its store a moment later, and may not fit there.
    if (ok && photosWaiting()) void photosKept().then(() => setStorageOk(photosFit()));
    else setStorageOk(ok);
    if (!ok) return null;
    storePicks(keepAs, picked);
    storeTurns(keepAs, turns.now);
    if (!kept.current) {
      kept.current = keepAs;
      setId(keepAs);
      window.history.replaceState(null, "", `/design/${keepAs}`);
    }
    return keepAs;
  };
  const keep = (next: Step) => {
    setDesignState(next.design);
    setPicks(next.picks);
    store(next.design, name, next.picks);
  };
  /**
   * Changes the design, as one step to undo. Changes in the same `group` one after another
   * (a text being written) make a single step together. `picked`: the picks as they are from here on, where they change.
   */
  const setDesign = (next: Design, group?: string, picked = picks) => {
    if (!group || group !== run.current) past.current = [...past.current.slice(1 - MAX_UNDO), { design, picks }];
    run.current = group ?? null;
    future.current = [];
    keep({ design: next, picks: picked });
  };
  /** Goes one step back; hands back the design it went to, or null with nothing to undo. */
  const undo = () => {
    const prev = past.current.at(-1);
    if (!prev) return null;
    past.current = past.current.slice(0, -1);
    future.current = [{ design, picks }, ...future.current];
    run.current = null;
    keep(prev);
    return prev.design;
  };
  /** Brings back the step undone last; hands back the design it went to, or null with nothing to redo. */
  const redo = () => {
    const [next, ...rest] = future.current;
    if (!next) return null;
    future.current = rest;
    past.current = [...past.current, { design, picks }];
    run.current = null;
    keep(next);
    return next.design;
  };
  /** How far page `faceId` was last turned, in degrees clockwise from its own right way up. */
  const turnOf = useCallback((faceId: string) => turns.now[faceId] ?? 0, [turns]);
  /** Remembers page `faceId` turned `deg`; a design not kept yet takes it along from its first change on. */
  const keepTurn = useCallback(
    (faceId: string, deg: number) => {
      const { [faceId]: before = 0, ...others } = turns.now;
      if (deg === before) return;
      turns.now = deg ? { ...others, [faceId]: deg } : others;
      if (kept.current) storeTurns(kept.current, turns.now);
    },
    [turns],
  );
  /** Keeps the design as it is, new ones too; hands back its id, or null where storage is full. */
  const save = () => store(design);
  /** Renames the design as it is written; a blank name waits, and goes back to the default when left blank. */
  const setName = (to: string) => {
    setNameState(to);
    if (to.trim()) store(design, to);
  };
  const settleName = () => {
    if (name.trim() || !template) return;
    setName(defaultName(template));
  };

  return { id, template, net, design, picks, turnOf, keepTurn, setDesign, undo, redo, save, name, setName, settleName, storageOk };
}
