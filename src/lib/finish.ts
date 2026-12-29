// Finishing a custom net: its glue tabs and the cuts inside pages where pages pass through each other,
// and keeping the finished templates in this browser.

import { apply, foldTransforms, foldTree, type Mat, type NetTemplate, type Slot, type Tab, type Vec2, type Vec3 } from "./net";
import { CUSTOM_NET_KEY } from "./design";
import { cubeCustomNet, customToTemplate, NAME_MAX, newId, getTemplate, readCustomNet, withParts, type CustomNet } from "./templates";
import { copyTemplate, withOwnFlaps } from "./copyTemplate";
import { fitsOn, type Window } from "./windows";
import { inside, isLineKind, keepOn, type InnerLine } from "./lines";
import type { EdgeShape } from "./edges";
import { withLocks } from "./flaps";

/**
 * Where two pages pass through each other once folded: the line they share there, on each page's flat outline.
 * The cut goes on one of them, so the other can slide through it.
 */
export type InnerCut = {
  /** Stays the same while the two pages do: "pageA|pageB|n", the pages in order. */
  key: string;
  faces: [string, string];
  /** The cut on each of the two pages, in that page's own (flat net) coordinates. */
  on: Record<string, [Vec2, Vec2]>;
  /** The page the cut goes on unless the user moves it: the one farther from the base, but never one it would cut in two while the other stays whole. */
  side: string;
};

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Cuts shorter than this (mm) are left out: the pages only graze. */
const MIN_CUT = 0.5;
/** How near (mm) a cut may run to a page's outline and still count as lying on it. */
const ON_EDGE = 0.05;

/** A point in space, back on the flat page whose fold is `m`. */
function local(m: Mat, w: Vec3): Vec2 {
  const d: Vec3 = [w[0] - m[3], w[1] - m[7], w[2] - m[11]];
  return [m[0] * d[0] + m[4] * d[1] + m[8] * d[2], m[1] * d[0] + m[5] * d[1] + m[9] * d[2]];
}

function distToSegment(p: Vec2, a: Vec2, b: Vec2) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

const onOutline = (p: Vec2, poly: Vec2[]) => poly.some((a, i) => distToSegment(p, a, poly[(i + 1) % poly.length]) < ON_EDGE);

/** Whether a cut runs from edge to edge of a page, taking a part of it off. */
const splits = (cut: [Vec2, Vec2], poly: Vec2[]) => cut.every((p) => onOutline(p, poly));

const sameLine = ([a, b]: [Vec2, Vec2], [c, d]: [Vec2, Vec2]) => {
  const near = (p: Vec2, q: Vec2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < ON_EDGE;
  return (near(a, c) && near(b, d)) || (near(a, d) && near(b, c));
};

/**
 * Every place two pages pass through each other once the net is folded. Pages that only touch — along a fold,
 * a glued seam, or one page's edge resting on another — are left out: only where one truly goes through the other,
 * as far as it goes in.
 */
export function innerCuts(net: Pick<NetTemplate, "faces" | "tabs" | "root">): InnerCut[] {
  const t = foldTransforms(net, 1);
  const tree = foldTree(net);
  const depth = (id: string): number => {
    const link = tree.get(id);
    return link ? 1 + depth(link.parent) : 0;
  };
  const frames = net.faces
    .filter((f) => tree.has(f.id))
    .map((f, i) => {
      const m = t.get(f.id)!;
      return { f, i, m, n: [m[2], m[6], m[10]] as Vec3, o: [m[3], m[7], m[11]] as Vec3, world: f.points.map((p) => apply(m, [p[0], p[1], 0])) };
    });
  type Frame = (typeof frames)[number];

  /** Where page `a`'s outline crosses page `b`'s plane, as stretches along the line `u` the two planes share. */
  const spans = (a: Frame, b: Frame, u: Vec3) => {
    const s = a.world.map((w) => dot(b.n, sub(w, b.o)));
    const at: { t: number; w: Vec3 }[] = [];
    for (let k = 0; k < s.length; k++) {
      const [s1, s2] = [s[k], s[(k + 1) % s.length]];
      // A corner just on the plane counts as in front of it, so touching is not crossing.
      if (s1 >= -1e-7 === s2 >= -1e-7) continue;
      const [w1, w2] = [a.world[k], a.world[(k + 1) % s.length]];
      const f = s1 / (s1 - s2);
      const w: Vec3 = [w1[0] + (w2[0] - w1[0]) * f, w1[1] + (w2[1] - w1[1]) * f, w1[2] + (w2[2] - w1[2]) * f];
      at.push({ t: dot(u, w), w });
    }
    at.sort((p, q) => p.t - q.t);
    const out: { from: number; to: number; base: Vec3 }[] = [];
    for (let k = 0; k + 1 < at.length; k += 2) out.push({ from: at[k].t, to: at[k + 1].t, base: at[k].w });
    return out;
  };

  const cuts: InnerCut[] = [];
  for (let i = 0; i < frames.length; i++)
    for (let j = i + 1; j < frames.length; j++) {
      const [A, B] = [frames[i], frames[j]];
      const d = cross(A.n, B.n);
      const dl = Math.hypot(...d);
      // Parallel pages never cross along a line.
      if (dl < 1e-4) continue;
      const u = d.map((v) => v / dl) as Vec3;
      let n = 0;
      for (const sa of spans(A, B, u))
        for (const sb of spans(B, A, u)) {
          const [from, to] = [Math.max(sa.from, sb.from), Math.min(sa.to, sb.to)];
          if (to - from < MIN_CUT) continue;
          const at = (tt: number): Vec3 => {
            const k = tt - dot(u, sa.base);
            return [sa.base[0] + u[0] * k, sa.base[1] + u[1] * k, sa.base[2] + u[2] * k];
          };
          const [p, q] = [at(from), at(to)];
          const onA: [Vec2, Vec2] = [local(A.m, p), local(A.m, q)];
          const onB: [Vec2, Vec2] = [local(B.m, p), local(B.m, q)];
          const mid = (s: [Vec2, Vec2]): Vec2 => [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2];
          // Along either page's outline it only rests there.
          if (onOutline(mid(onA), A.f.points) || onOutline(mid(onB), B.f.points)) continue;
          const [da, db] = [depth(A.f.id), depth(B.f.id)];
          const [splitsA, splitsB] = [splits(onA, A.f.points), splits(onB, B.f.points)];
          const onLater = splitsA !== splitsB ? splitsA : db > da || (db === da && B.i > A.i);
          const side = onLater ? B.f.id : A.f.id;
          // Pages lying on each other go through a third in one place: that is one cut.
          if (cuts.some((c) => c.side === side && sameLine(c.on[side], onLater ? onB : onA))) continue;
          cuts.push({
            key: `${A.f.id}|${B.f.id}|${n++}`,
            faces: [A.f.id, B.f.id],
            on: { [A.f.id]: onA, [B.f.id]: onB },
            side,
          });
        }
    }
  return cuts;
}

/** Which page each inner cut is on, by its key: a page, or null where it was taken away. Cuts not listed keep their own side. */
export type CutSides = Record<string, string | null>;

/** The cuts inside pages, as drawn on the net, with the user's choices made. */
export function slotsOf(cuts: InnerCut[], sides: CutSides): Slot[] {
  return cuts.flatMap((c) => {
    const face = c.key in sides ? sides[c.key] : c.side;
    if (!face || !c.on[face]) return [];
    const [a, b] = c.on[face];
    return [{ face, a, b }];
  });
}

// ---------------------------------------------------------------------------
// Finished templates, kept in this browser.

/** A finished template: the net, its glue tabs, where its inner cuts go, the windows cut out of its pages and the lines drawn on them. */
export type SavedTemplate = { id: string; net: CustomNet; tabs: Tab[]; sides: CutSides; windows: Window[]; lines: InnerLine[]; profiles: EdgeShape[]; saved: number };

/** What finishing a net chooses beyond its shape. */
export type Finishing = { tabs: Tab[]; sides: CutSides; windows?: Window[]; lines?: InnerLine[]; profiles?: EdgeShape[] };

export const SAVED_KEY = "foldie:my-templates";
/** Saved templates go by this slug prefix wherever a template is named. */
export const SAVED_PREFIX = "my-";
export const savedSlug = (id: string) => `${SAVED_PREFIX}${id}`;
export const savedId = (slug: string) => (slug.startsWith(SAVED_PREFIX) ? slug.slice(SAVED_PREFIX.length) : null);

/** A saved template as read from storage or a file; null where it is not one. */
export function readSavedTemplate(s: unknown): SavedTemplate | null {
  if (!s || typeof s !== "object") return null;
  const t = s as Record<string, unknown>;
  const net = readCustomNet(t.net);
  if (!net || typeof t.id !== "string") return null;
  const list = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
  return { id: t.id, net: { ...net, name: net.name.slice(0, NAME_MAX) }, tabs: list(t.tabs), sides: (t.sides as CutSides) ?? {}, windows: list(t.windows), lines: list<InnerLine>(t.lines).filter((l) => isLineKind(l?.kind)), profiles: list(t.profiles), saved: Number(t.saved) || 0 };
}

function readSaved(raw: string | null): SavedTemplate[] {
  try {
    const list = JSON.parse(raw ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.flatMap((s) => {
      const t = readSavedTemplate(s);
      return t ? [t] : [];
    });
  } catch {
    return [];
  }
}

export function loadSaved(): SavedTemplate[] {
  try {
    return readSaved(localStorage.getItem(SAVED_KEY));
  } catch {
    return [];
  }
}

export function getSaved(id: string) {
  return loadSaved().find((s) => s.id === id) ?? null;
}

/** Keeps `t`, in place of the one with its id if there is one. False where storage is full. */
export function storeSaved(t: SavedTemplate): boolean {
  const list = loadSaved();
  const at = list.findIndex((s) => s.id === t.id);
  const next = at < 0 ? [t, ...list] : list.map((s, i) => (i === at ? t : s));
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SAVED_EVENT));
    return true;
  } catch {
    return false;
  }
}

/** Renames saved template `id`, and the net open in the editor if it is that one. False where nothing changed. */
export function renameSaved(id: string, name: string): boolean {
  const saved = getSaved(id);
  const to = name.trim().slice(0, NAME_MAX);
  if (!saved || !to || to === saved.net.name) return false;
  if (!storeSaved({ ...saved, net: { ...saved.net, name: to } })) return false;
  try {
    const open = readCustomNet(JSON.parse(localStorage.getItem(CUSTOM_NET_KEY) ?? "null"));
    if (open?.id === id) localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify({ ...open, name: to }));
  } catch {
    /* the editor keeps the old name */
  }
  return true;
}

/** Takes saved template `id` out of the list. Its designs are the caller's to take away. */
export function deleteSaved(id: string) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(loadSaved().filter((s) => s.id !== id)));
    window.dispatchEvent(new Event(SAVED_EVENT));
  } catch {
    /* nothing taken away */
  }
}

export const SAVED_EVENT = "foldie:saved";

/** The net open in the template editor, if any. */
export function loadCustomNet(): CustomNet | null {
  try {
    const raw = localStorage.getItem(CUSTOM_NET_KEY);
    return raw ? readCustomNet(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/**
 * The net to open the template editor with: with the flaps it was finished with, where its shape is still the one that was.
 * They are kept on the net from here on, the saved one too: taken off in the editor, they stay off.
 */
export function loadNetToEdit(): CustomNet | null {
  const net = loadCustomNet();
  const saved = net?.id ? getSaved(net.id) : null;
  if (!net || !saved || shapeOf(saved.net) !== shapeOf(net)) return net;
  const own = withOwnFlaps(net, saved.tabs);
  if (own === net || !storeSaved({ ...saved, net: withOwnFlaps(saved.net, saved.tabs) })) return own;
  try {
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(own));
  } catch {
    /* the editor keeps it with the next change */
  }
  return own;
}

export const newSavedId = () => newId("t");

/** The net's shape alone and how its ends are closed, its name left out: a saved template keeps its tabs and cuts while this stays the same. */
const shapeOf = (n: CustomNet) => JSON.stringify([n.root, n.points, Object.entries(n.pages).map(([id, p]) => [id, p.corners, p.fold]), n.closures?.length ? n.closures : null, ...(n.flaps?.length ? [n.flaps] : [])]);

/**
 * The tabs, cut sides, windows, lines and edge profiles to start from: the tabs, sides and profiles saved with this net if its shape has not changed since,
 * else worked out afresh; its windows wherever their page is still there and they still fit on it, its lines wherever their page is still there.
 */
export function finishFrom(net: CustomNet): Required<Finishing> {
  const saved = net.id ? getSaved(net.id) : null;
  const t = customToTemplate(net);
  const faces = new Map(t.faces.map((f) => [f.id, f]));
  const same = !!saved && shapeOf(saved.net) === shapeOf(net);
  /** Those its shape comes with that have changed with it since it was saved are made afresh; any other is as it was saved, changed or taken away. */
  const startFrom = <T extends { id: string }>(kept: T[] = [], was: T[] = [], now: T[] = []): T[] => {
    if (!saved) return now;
    if (same) return kept;
    const as = (x: T, list: T[]) => list.some((y) => JSON.stringify(y) === JSON.stringify(x));
    const fresh = now.filter((x) => !as(x, was));
    const stale = new Set([...fresh, ...was.filter((x) => !as(x, now))].map((x) => x.id));
    return [...kept.filter((x) => !stale.has(x.id)), ...fresh];
  };
  const windows = startFrom(saved?.windows, saved?.net.holes, t.windows).filter((w) => faces.has(w.face) && fitsOn(w, faces.get(w.face)!));
  // A line the net came with may run nearer to an edge than one drawn by hand: it stays, as long as it is on its page.
  const given = new Set((t.lines ?? []).map((l) => l.id));
  const lines = startFrom(saved?.lines, saved?.net.lines, t.lines).flatMap((l) => {
    const face = faces.get(l.face);
    if (!face) return [];
    return [given.has(l.id) && inside(l.a, face.points) && inside(l.b, face.points) ? l : keepOn(l, face)];
  });
  if (saved && same) return { tabs: saved.tabs, sides: saved.sides, windows, lines, profiles: saved.profiles };
  return { tabs: t.tabs, sides: {}, windows, lines, profiles: t.profiles ?? [] };
}

/**
 * Keeps the net among the user's own templates, in its own place if it has one, and opens it in the editor as kept.
 * Without tabs and sides, those it was saved with stay, or are worked out afresh. Hands back the kept net, or null where storage is full.
 */
export function keepCustomNet(net: CustomNet, finish: Finishing = finishFrom(net)): CustomNet | null {
  const id = net.id ?? newSavedId();
  const kept = { ...net, id };
  if (!storeSaved({ id, net: kept, tabs: finish.tabs, sides: finish.sides, windows: finish.windows ?? [], lines: finish.lines ?? [], profiles: finish.profiles ?? [], saved: Date.now() })) return null;
  try {
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(kept));
  } catch {
    /* the template is saved; the editor keeps what it had */
  }
  return kept;
}

/** A saved template as a net to design on and print: its own tabs, its inner cuts on the pages chosen. */
export function savedToTemplate(s: SavedTemplate): NetTemplate {
  return finishedTemplate(s.net, s, savedSlug(s.id));
}

/** The net as it is designed and printed, finished as chosen. */
export function finishedTemplate(net: CustomNet, finish: Finishing, slug = "custom"): NetTemplate {
  const t = customToTemplate(net);
  return withLocks({ ...withParts(t, net), slug, tabs: finish.tabs, slots: slotsOf(innerCuts(t), finish.sides), windows: finish.windows ?? [], lines: finish.lines ?? [], profiles: finish.profiles ?? [] });
}

/** Opens a new template in the editor, starting from a cube: nothing saved or worked on before carries over. */
export function startNewNet() {
  try {
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(cubeCustomNet()));
  } catch {
    /* storage full: the editor starts from a cube anyway */
  }
}

/** Opens a copy of built-in template `slug` in the editor, blank: kept, it is a new template of the user's own. */
export function changeTemplate(slug: string) {
  const template = getTemplate(slug);
  if (!template) return;
  try {
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(copyTemplate(template)));
  } catch {
    /* storage full: the editor opens on what it had */
  }
}

/** Opens saved template `slug` in the editor, so finishing it again keeps it in its own place. */
export function editSaved(slug: string) {
  const id = savedId(slug);
  const saved = id && getSaved(id);
  if (!saved) return;
  try {
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify({ ...saved.net, id: saved.id }));
    // Its flaps go onto the net now, not while the editor draws for the first time with the shelf still there.
    loadNetToEdit();
  } catch {
    /* storage full: the editor opens on what it had */
  }
}

// The saved list as a store React can watch, the same list for as long as storage holds the same text.
let cache: { raw: string | null; list: SavedTemplate[] } = { raw: null, list: [] };
const EMPTY: SavedTemplate[] = [];
export function savedSnapshot(): SavedTemplate[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(SAVED_KEY);
  } catch {
    return EMPTY;
  }
  if (raw !== cache.raw) cache = { raw, list: readSaved(raw) };
  return cache.list;
}
export const savedServerSnapshot = () => EMPTY;
export function subscribeSaved(on: () => void) {
  window.addEventListener("storage", on);
  window.addEventListener(SAVED_EVENT, on);
  return () => {
    window.removeEventListener("storage", on);
    window.removeEventListener(SAVED_EVENT, on);
  };
}
