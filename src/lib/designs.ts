import { normalizeDesign, normalizePicks, type Design, type PatternPicks } from "./design";
import { getSaved } from "./finish";
import type { Face } from "./net";
import { DESIGN_PAGES, DESIGN_ROW, findNewPhotos, packPhotos, photoReadings, photosOpen, subscribePhotosHere, unpackPhotos } from "./photos";
import { getTemplate, NAME_MAX, newId } from "./templates";

// ---------------------------------------------------------------------------
// Designs, kept in this browser apart from the templates they are drawn on.
// The list holds only names and dates; each design's pages sit under a key of their own, so a
// full storage turns away one design, never the whole list. Their photos are kept apart (lib/photos).

/** A design as the list knows it: what it is called, the template it is on, when it was made and last changed. */
export type DesignInfo = { id: string; name: string; template: string; created: number; updated: number };

export const DESIGNS_KEY = "foldie:my-designs";
export const designKey = (id: string) => `${DESIGN_PAGES}${id}`;
export const DESIGNS_EVENT = "foldie:designs";
/** How a design was last set up to print: kept apart from its pages, so it never costs a design its place. */
export const printKey = (id: string) => `foldie:print:${id}`;
/** The colours last picked for each pattern in a design, kept apart from its pages likewise. */
export const picksKey = (id: string) => `foldie:pattern-colours:${id}`;
/** Which way round each page of a design was last turned, kept apart from its pages likewise. */
export const turnsKey = (id: string) => `foldie:page-turns:${id}`;
/** The photos to pick for a design, kept apart from its pages likewise. */
export const rowKey = (id: string) => `${DESIGN_ROW}${id}`;
/** Where a design was kept before designs had places of their own: one per template. */
const OLD_PREFIX = "foldie:design:";

export const newDesignId = () => newId("d");

/** The name of template `slug`, built in or the user's own; null where it is gone. */
export function templateName(slug: string): string | null {
  const own = slug.startsWith("my-") ? getSaved(slug.slice(3)) : null;
  return own?.net.name ?? getTemplate(slug)?.name ?? null;
}

function readList(raw: string | null): DesignInfo[] {
  try {
    const list = JSON.parse(raw ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.flatMap((d) =>
      typeof d?.id === "string" && typeof d.template === "string"
        ? [{ id: d.id, name: String(d.name ?? "").slice(0, NAME_MAX) || "Design", template: d.template, created: Number(d.created) || 0, updated: Number(d.updated) || 0 }]
        : [],
    );
  } catch {
    return [];
  }
}

function writeList(list: DesignInfo[]): boolean {
  try {
    localStorage.setItem(DESIGNS_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(DESIGNS_EVENT));
    return true;
  } catch {
    return false;
  }
}

/**
 * Moves designs kept the old way, one per template, into the list, each named after its template.
 * A design whose template is gone goes with it. Quiet: it runs while React reads the list.
 */
export function moveOldDesigns() {
  let keys: string[];
  try {
    keys = Object.keys(localStorage).filter((k) => k.startsWith(OLD_PREFIX));
  } catch {
    return;
  }
  if (!keys.length) return;
  const list = readList(localStorage.getItem(DESIGNS_KEY));
  const now = Date.now();
  // One at a time, the old key let go only once the new place and the list both hold it.
  for (const key of keys) {
    const template = key.slice(OLD_PREFIX.length);
    const name = templateName(template);
    const raw = localStorage.getItem(key);
    if (name && raw) {
      const id = newDesignId();
      const info = { id, name: defaultName(template), template, created: now, updated: now };
      try {
        localStorage.setItem(designKey(id), raw);
        localStorage.setItem(DESIGNS_KEY, JSON.stringify([info, ...list]));
        list.unshift(info);
      } catch {
        localStorage.removeItem(designKey(id));
        return; // storage full: the rest stay where they were, and are tried again next time
      }
    }
    localStorage.removeItem(key);
  }
}

/** Every design, last changed first. */
export function loadDesigns(): DesignInfo[] {
  moveOldDesigns();
  try {
    return readList(localStorage.getItem(DESIGNS_KEY)).sort((a, b) => b.updated - a.updated);
  } catch {
    return [];
  }
}

export function getDesignInfo(id: string): DesignInfo | null {
  return loadDesigns().find((d) => d.id === id) ?? null;
}

/** Design `id`'s pages, shaped to `faces`; null where there is none. */
export function loadDesignPages(id: string, faces: Face[]): Design | null {
  try {
    const raw = localStorage.getItem(designKey(id));
    return raw ? normalizeDesign(unpackPhotos(raw), faces) : null;
  } catch {
    return null;
  }
}

/** The name a new design on `template` starts with: "My Cube Design". */
export function defaultName(template: string): string {
  const base = (templateName(template) ?? "").trim();
  if (!base) return "My Design";
  const mine = /^[Mm][Yy](?!\p{Ll})/u.test(base);
  const end = /(^|\s)design$/i.test(base) ? "" : " Design";
  const full = `${mine ? "" : "My "}${base}${end}`;
  if (full.length <= NAME_MAX) return full;
  return fitName(base, end);
}

/** `base` then `end`, `base` cut after a whole word and marked … where the two are too long for a name. */
function fitName(base: string, end: string): string {
  if (base.length + end.length <= NAME_MAX) return `${base}${end}`;
  const room = NAME_MAX - end.length - 1;
  const cut = base.slice(0, room + 1).lastIndexOf(" ");
  return `${base.slice(0, cut > 0 ? cut : room).trimEnd()}…${end}`;
}

/**
 * Keeps `design` as design `id` on `template`, made new if there is none by that id,
 * called `name` where one is given, with the photos to pick in `row`, where given. False where storage is full.
 */
export function storeDesign(id: string, template: string, design: Design, name?: string, row?: string[]): boolean {
  try {
    // Packed together: a photo the store turned away is tried again wherever it is.
    const packed = JSON.parse(packPhotos({ design, row }));
    localStorage.setItem(designKey(id), JSON.stringify(packed.design));
    if (row) keepRow(id, packed.row);
  } catch {
    return false;
  }
  const list = loadDesigns();
  const now = Date.now();
  const at = list.find((d) => d.id === id);
  const called = name?.trim().slice(0, NAME_MAX) || at?.name || defaultName(template);
  const info: DesignInfo = at ? { ...at, name: called, updated: now } : { id, name: called, template, created: now, updated: now };
  return writeList([info, ...list.filter((d) => d.id !== id)]);
}

/** Keeps the photos to pick, by name. Whole ones, where there is no large store, would take the room of the designs. */
function keepRow(id: string, packed: string[]) {
  const names = packed.filter((p) => !p.startsWith("data:"));
  try {
    if (names.length) localStorage.setItem(rowKey(id), JSON.stringify(names));
    else localStorage.removeItem(rowKey(id));
  } catch {
    /* storage full: kept for this visit only */
  }
}

/** The photos to pick for design `id`, also the ones on none of its pages, in order. One that can't be read keeps its name, so keeping the row again loses nothing. */
export function loadRow(id: string): string[] {
  try {
    const row = unpackPhotos(localStorage.getItem(rowKey(id)) ?? "[]");
    return Array.isArray(row) ? row.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

/** Renames design `id`. False where nothing changed. */
export function renameDesign(id: string, name: string): boolean {
  const to = name.trim().slice(0, NAME_MAX);
  const list = loadDesigns();
  const at = list.find((d) => d.id === id);
  if (!at || !to || to === at.name) return false;
  return writeList(list.map((d) => (d.id === id ? { ...d, name: to } : d)));
}

/** A copy of design `id`, next to it, named as a copy; its id, or null where storage is full. */
export function duplicateDesign(id: string): string | null {
  const list = loadDesigns();
  const at = list.find((d) => d.id === id);
  const raw = at && localStorage.getItem(designKey(id));
  if (!at || !raw) return null;
  const copy = newDesignId();
  try {
    localStorage.setItem(designKey(copy), raw);
  } catch {
    return null;
  }
  const print = loadPrint(id);
  if (print) storePrint(copy, print);
  storePicks(copy, loadPicks(id));
  storeTurns(copy, loadTurns(id));
  try {
    const row = localStorage.getItem(rowKey(id));
    if (row) localStorage.setItem(rowKey(copy), row);
  } catch {
    /* storage full: the copy has the photos on its pages to pick */
  }
  const now = Date.now();
  const name = fitName(at.name, " copy");
  return writeList([{ id: copy, name, template: at.template, created: now, updated: now }, ...list]) ? copy : null;
}

/** The paper and size design `id` was last set to print at: the paper's id and the scale; and whether it prints without its creases. */
export type PrintSettings = { paper: string; scale: number; noCreases?: boolean };

export function loadPrint(id: string): PrintSettings | null {
  try {
    const v = JSON.parse(localStorage.getItem(printKey(id)) ?? "null");
    if (!(v && typeof v.paper === "string" && typeof v.scale === "number" && v.scale > 0)) return null;
    return v.noCreases === true ? { paper: v.paper, scale: v.scale, noCreases: true } : { paper: v.paper, scale: v.scale };
  } catch {
    return null;
  }
}

export function storePrint(id: string, settings: PrintSettings) {
  try {
    localStorage.setItem(printKey(id), JSON.stringify(settings));
  } catch {
    /* storage full: kept for this visit only */
  }
}

export function loadPicks(id: string): PatternPicks {
  try {
    return normalizePicks(JSON.parse(localStorage.getItem(picksKey(id)) ?? "null"));
  } catch {
    return {};
  }
}

export function storePicks(id: string, picks: PatternPicks) {
  try {
    if (Object.keys(picks).length) localStorage.setItem(picksKey(id), JSON.stringify(picks));
    else localStorage.removeItem(picksKey(id));
  } catch {
    /* storage full: kept for this visit only */
  }
}

/** Degrees each page was last turned by hand, clockwise from its own right way up; a page left upright is not in it. */
export type PageTurns = Record<string, number>;
/** Stored turns, anything broken left out. */
export function normalizeTurns(raw: unknown): PageTurns {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([, deg]) => Number.isFinite(deg) && deg !== 0));
}

export function loadTurns(id: string): PageTurns {
  try {
    return normalizeTurns(JSON.parse(localStorage.getItem(turnsKey(id)) ?? "null"));
  } catch {
    return {};
  }
}

export function storeTurns(id: string, turns: PageTurns) {
  try {
    if (Object.keys(turns).length) localStorage.setItem(turnsKey(id), JSON.stringify(turns));
    else localStorage.removeItem(turnsKey(id));
  } catch {
    /* storage full: kept for this visit only */
  }
}

/** Takes away all that is kept of design `id`, apart from its place in the list. */
function forget(id: string) {
  for (const key of [designKey, printKey, picksKey, turnsKey, rowKey]) localStorage.removeItem(key(id));
}

export function deleteDesign(id: string) {
  forget(id);
  writeList(loadDesigns().filter((d) => d.id !== id));
}

/** The designs drawn on `template`. */
export const designsOn = (template: string, list = loadDesigns()) => list.filter((d) => d.template === template);

/** Takes away every design on `template`, as its template goes. */
export function deleteDesignsOn(template: string) {
  const list = loadDesigns();
  for (const d of list) if (d.template === template) forget(d.id);
  writeList(list.filter((d) => d.template !== template));
}

// The list as a store React can watch: the same array for as long as storage holds the same text and no photos were read since.
// Empty until their photos can be read too.
let cache: { raw: string | null; readings: number; list: DesignInfo[] } = { raw: null, readings: 0, list: [] };
const EMPTY: DesignInfo[] = [];
export function designsSnapshot(): DesignInfo[] {
  if (!photosOpen()) return EMPTY;
  moveOldDesigns();
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(DESIGNS_KEY);
  } catch {
    return EMPTY;
  }
  const readings = photoReadings();
  if (raw !== cache.raw || readings !== cache.readings) cache = { raw, readings, list: readList(raw).sort((a, b) => b.updated - a.updated) };
  return cache.list;
}
export const designsServerSnapshot = () => EMPTY;
export function subscribeDesigns(on: () => void) {
  // Another tab's change may name photos put in there.
  const elsewhere = () => void findNewPhotos().then(on);
  window.addEventListener("storage", elsewhere);
  window.addEventListener(DESIGNS_EVENT, on);
  // One changed there before this list was watched, too.
  const unwatch = subscribePhotosHere(on);
  return () => {
    unwatch();
    window.removeEventListener("storage", elsewhere);
    window.removeEventListener(DESIGNS_EVENT, on);
  };
}

