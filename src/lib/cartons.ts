// Known carton styles, each worked out from its width, depth and height as a net of its own: four walls, what closes them on
// top and what closes them below. A style is only a pick of the two; the rest is the same for all.

import type { ClosureKind } from "./boxes";
import { type Tab, type Vec2 } from "./net";
import { SNAP_SMALLEST } from "./snapLock";
import { TEMPLATE_DEFAULT, type CustomNet, type Page, type PageFlap } from "./templates";
import type { Window } from "./windows";

export type CartonStyle = "cube" | "tuck" | "tuck-notch" | "snap" | "gable" | "mailer" | "bakery";
/** Width (along the front), depth and height, in mm. */
export type Size = [number, number, number];
/** What can be on top: a glued page, a tuck flap (with a notch to pull it out by), a gable with a handle, a mailer's or a bakery box's lid, or nothing. */
export type TopKind = "plain" | "tuck" | "tuck-notch" | "gable" | "mailer" | "bakery" | "open";
/** What can be below: a glued page, a tuck flap, a snap-lock, a base the walls hang on, or nothing. */
export type BottomKind = "plain" | "tuck" | "tuck-notch" | "snap" | "tray" | "open";
/** An end, and the wall it hangs from: 0 the back, 1 the left, 2 the front, 3 the right. */
export type CartonEnd<K> = { kind: K; side: number };

/** An object in a custom net, its pages worked out from this: they go by its id, a dash and what they are. */
export type Carton = { id: string; style: CartonStyle; size: Size; top: CartonEnd<TopKind>; bottom: CartonEnd<BottomKind> };

const STYLES: Record<CartonStyle, { size: Size; top: TopKind; bottom: BottomKind }> = {
  cube: { size: [50, 50, 50], top: "plain", bottom: "plain" },
  tuck: { size: [50, 30, 80], top: "tuck", bottom: "tuck" },
  "tuck-notch": { size: [50, 30, 80], top: "tuck-notch", bottom: "tuck" },
  snap: { size: [60, 40, 80], top: "tuck", bottom: "snap" },
  gable: { size: [90, 60, 30], top: "gable", bottom: "snap" },
  mailer: { size: [90, 70, 25], top: "mailer", bottom: "tray" },
  bakery: { size: [80, 80, 35], top: "bakery", bottom: "tray" },
};

const isTuck = (kind: TopKind | BottomKind): kind is "tuck" | "tuck-notch" => kind === "tuck" || kind === "tuck-notch";

export const BACK = 0;
export const FRONT = 2;
const WALLS = ["back", "left", "front", "right"];

/** The carton of `style` as it is first put down, or as big as `size`. */
export const newCarton = (style: CartonStyle, id: string, size: Size = STYLES[style].size): Carton => ({
  id,
  style,
  size,
  top: { kind: STYLES[style].top, side: BACK },
  bottom: { kind: STYLES[style].bottom, side: FRONT },
});

/** The id of an object's page. */
export const cartonPage = (id: string, part: string) => `${id}-${part}`;
export const wallPage = (id: string, side: number) => cartonPage(id, WALLS[((side % 4) + 4) % 4]);

/** The largest any side can be pulled, and the smallest width, depth and height (mm) a carton can still be made at. */
export const LARGEST = 400;
export const smallest = (c: Carton): Size => {
  const across = c.bottom.kind === "snap" ? SNAP_SMALLEST : 20;
  return [across, across, 10];
};

/**
 * A gable's top, in mm as drawn for a box 90 × 60 mm; a smaller one has it smaller. The flaps over its short walls lean in
 * `lean` degrees off the roof. The handles stand up through them: an ear either end goes out over the flap, down to the
 * bottom of the notch beside it; from its shoulder on the rest of the handle stays between the two flaps.
 */
const GABLE = { lean: 26, wide: 85, deep: 60, flap: 24, flapRound: 14.5, ear: { high: 15.5, wide: 14 }, shoulder: 22, slant: 4, high: 34 };
/** The hole in a handle: from how far up it to how far, the paper beside it at least, and the longest it gets. */
const HOLE = { from: 11, to: 26, rim: 3.2, beside: 6, longest: 60 };
/** The deepest (mm) ears go between double walls or down inside the box. */
const EAR_DEEPEST = 40;
/** The deepest (mm) a mailer lid's tongue goes in behind the front. */
const TONGUE = 20;
/** The half-moon that locks a bakery box's lid: its width as a share of the edge, at most, and the paper it needs round it. */
const MOON = { share: 0.4, widest: 40, round: 3.6 };

/** Carton `c` as a net of its own, laid out from around 0, 0. */
export function layCarton(c: Carton): CustomNet {
  const [w, d, h] = c.size;
  const pages: Record<string, Page> = {};
  const points: Record<string, Vec2> = {};
  const rounds: Record<string, number> = {};
  const flaps: PageFlap[] = [];
  const holes: Window[] = [];
  const closures: { kind: ClosureKind; page: string; edge: number }[] = [];
  const spots = new Map<string, string>();
  const page = (part: string) => cartonPage(c.id, part);
  const round = (v: number) => Math.round(v * 1000) / 1000;
  /** The corner at `p`, the same one for every page that meets there. */
  const corner = (p: Vec2) => {
    const at: Vec2 = [round(p[0]), round(p[1])];
    const key = at.join();
    if (!spots.has(key)) {
      const id = page(`p${spots.size}`);
      spots.set(key, id);
      points[id] = at;
    }
    return spots.get(key)!;
  };
  const put = (part: string, outline: Vec2[], fold = 90, layer?: number) => {
    pages[page(part)] = { corners: outline.map(corner), fold: Math.round(fold * 1000) / 1000, ...(layer && { layer }) };
  };
  /** A page with some of its corners cut round: each with its radius, 0 where it is sharp. */
  const cut = (part: string, outline: [Vec2, number][], fold: number, layer?: number) => {
    put(part, outline.map(([p]) => p), fold, layer);
    for (const [p, r] of outline) if (r) rounds[corner(p)] = r;
  };
  const outlineOf = (part: string) => pages[page(part)].corners.map((k) => points[k]);
  const edge = (part: string, i: number): [Vec2, Vec2] => {
    const o = outlineOf(part);
    return [o[i], o[(i + 1) % o.length]];
  };
  /** A point `s` mm along edge a→b and `out` mm off it, on the far side from its page (whose corners run clockwise). */
  const off = ([a, b]: [Vec2, Vec2], s: number, out: number): Vec2 => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u: Vec2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    return [a[0] + u[0] * s + u[1] * out, a[1] + u[1] * s - u[0] * out];
  };
  /** A page `deep` mm deep hung on edge `i` of `on`: its edge 0 the fold, 2 the one across. */
  const hang = (part: string, on: string, i: number, deep: number, fold = 90, layer?: number) => {
    const e = edge(on, i);
    const l = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]);
    put(part, [e[1], e[0], off(e, 0, deep), off(e, l, deep)], fold, layer);
  };
  const flap = (part: string, i: number, kind: PageFlap["kind"], more: Partial<Tab> = {}) => {
    const { corners } = pages[page(part)];
    flaps.push({ page: page(part), from: corners[i], to: corners[(i + 1) % corners.length], kind, ...more });
  };
  const wall = (side: number) => WALLS[((side % 4) + 4) % 4];
  /** How wide wall `side` is, and how far it is to the one across. */
  const along = (side: number) => (side % 2 ? d : w);
  const across = (side: number) => (side % 2 ? w : d);

  // The walls, each with its corners from the top left one round, as seen from outside: edge 0 its top, 2 its bottom.
  const tray = c.bottom.kind === "tray";
  if (tray) {
    // Hung on the base, the front above it: it faces you once folded.
    put("bottom", [[0, 0], [w, 0], [w, d], [0, d]]);
    put("front", [[0, -h], [w, -h], [w, 0], [0, 0]]);
    put("right", [[w + h, 0], [w + h, d], [w, d], [w, 0]]);
    put("back", [[w, d + h], [0, d + h], [0, d], [w, d]]);
    put("left", [[-h, d], [-h, 0], [0, 0], [0, d]]);
  } else {
    let x = 0;
    for (let side = 0; side < 4; side++) {
      const to = x + along(side);
      put(wall(side), [[x, 0], [to, 0], [to, h], [x, h]]);
      x = to;
    }
  }

  // Below.
  if (c.bottom.kind === "plain" || isTuck(c.bottom.kind)) {
    hang("bottom", wall(c.bottom.side), 2, across(c.bottom.side));
    if (isTuck(c.bottom.kind)) closures.push({ kind: c.bottom.kind, page: page(wall(c.bottom.side)), edge: 2 });
  } else if (c.bottom.kind === "snap") {
    // Its recess goes on a long wall.
    const side = along(c.bottom.side) >= across(c.bottom.side) ? c.bottom.side : c.bottom.side + 1;
    closures.push({ kind: "snap", page: page(wall(side)), edge: 2 });
  }

  // On top, from wall `s`: a gable's roofs come from the long walls.
  const s = c.top.kind === "gable" && along(c.top.side) < across(c.top.side) ? c.top.side + 1 : c.top.side;
  const [wide, deep] = [along(s), across(s)];
  if (tray && (c.top.kind === "mailer" || c.top.kind === "open")) {
    // The walls beside the lid's are double and lock in the base, holding the ears of the other two between them: no glue.
    for (const k of [1, 3]) flap(wall(s + k), 0, "wall", { lock: true });
    for (const k of [0, 2]) for (const i of [1, 3]) flap(wall(s + k), i, "dust", { shape: "square", depth: Math.min(deep / 2 - 1, EAR_DEEPEST) });
  }
  // Standing on its bottom wherever it is shown: folded round the bottom page, or as if there were one under its front.
  const based = !!pages[page("bottom")] && (tray || c.bottom.side % 4 === FRONT);
  if (c.top.kind === "gable") gable();
  else if (c.top.kind !== "open") {
    // A mailer's lid lies on the rims of the double walls.
    hang("top", wall(s), 0, deep, 90, c.top.kind === "mailer" ? 1 : undefined);
    if (isTuck(c.top.kind)) closures.push({ kind: c.top.kind, page: page(wall(s)), edge: 0 });
    if (c.top.kind === "mailer") {
      // A tongue in behind the front, and ears down either side.
      flap("top", 2, "tuck", { depth: Math.min(h - 1, TONGUE) });
      for (const i of [1, 3]) flap("top", i, "dust", { shape: "taper", depth: Math.min(h - 1, deep * 0.35, wide / 2 - 1, EAR_DEEPEST * 0.6) });
    }
    if (c.top.kind === "bakery") {
      // A front and two sides glued at their corners, down over the tray's: the front locks with a half-moon.
      const moon = Math.min(wide * MOON.share, MOON.widest);
      const over = Math.min(h - 1, Math.max(h * 0.6, moon / 2 + MOON.round));
      for (const [part, i] of [["top-side-a", 1], ["top-front", 2], ["top-side-b", 3]] as const) hang(part, "top", i, over, 90, 1);
      flap("top-front", 2, "moon", { across: (over - MOON.round) * 2 });
    }
  }

  const root = page(based ? "bottom" : "front");
  return {
    name: TEMPLATE_DEFAULT,
    root,
    points,
    pages,
    ...(Object.keys(rounds).length && { rounds }),
    ...(closures.length && { closures }),
    ...(flaps.length && { flaps }),
    ...(holes.length && { holes }),
    ...(!based && { stands: { [root]: edge("front", 2) } }),
    objects: [c],
  };

  /**
   * A flat roof in two halves from walls `s` and the one across, meeting in the middle, a handle on each standing up from
   * there. Over either other wall a flap leans in, the handles' ears going out through a slit in it.
   */
  function gable() {
    const tan = Math.tan((GABLE.lean * Math.PI) / 180);
    // The ears and flaps fit the box both ways, the handle between them its width.
    const k = Math.min(1, wide / GABLE.wide, deep / GABLE.deep);
    const grip = Math.min(1, wide / GABLE.wide);
    const [ear, shoulder] = [{ high: GABLE.ear.high * k, wide: GABLE.ear.wide * k }, GABLE.shoulder * k];
    // Half the handle from the box's end inwards, along its fold and up from it, and how round each corner is. Past its ear
    // it runs just under the flap.
    const half: [number, number, number][] = [
      [0, 0, 0],
      [0, ear.high, 6 * k],
      [ear.wide - 0.4 * k, ear.high, 5 * k],
      [ear.wide, ear.wide * tan, 0],
      [shoulder, shoulder * tan - 0.3 * k, 2 * k],
      [shoulder + GABLE.slant * grip, GABLE.high * grip, 4 * grip],
    ];
    const outline = [...half, ...half.map(([x, y, r]) => [wide - x, y, r]).reverse()];
    for (const [name, on] of [["a", wall(s)], ["b", wall(s + 2)]]) {
      hang(`roof-${name}`, on, 0, deep / 2);
      const e = edge(on, 0);
      cut(`handle-${name}`, outline.map(([x, y, r]) => [off(e, x, deep / 2 + y), r]), -90, 1);
      // As wide as the handle leaves room for either side; one too small for a hole has none.
      const [from, to] = [Math.max(HOLE.from * grip, HOLE.rim), Math.min(HOLE.to * grip, GABLE.high * grip - HOLE.rim)];
      const long = Math.min(HOLE.longest, wide - 2 * (shoulder + Math.max(HOLE.beside * grip, HOLE.rim + 1.5)));
      if (long < 5 || to - from < 3) continue;
      const [x, y] = off(e, wide / 2, deep / 2 + (from + to) / 2);
      holes.push({ id: page(`hole-${name}`), face: page(`handle-${name}`), shape: "grip", x, y, w: long, h: to - from, rotate: Math.round((Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]) * 180) / Math.PI) });
    }
    for (const [name, on] of [["a", wall(s + 1)], ["b", wall(s + 3)]]) {
      const e = edge(on, 0);
      const high = GABLE.flap * k;
      const round = GABLE.flapRound * k;
      cut(`gable-${name}`, [[off(e, 0, 0), 0], [off(e, high, high), round], [off(e, deep - high, high), round], [off(e, deep, 0), 0]], 90 - GABLE.lean);
    }
    // The handles only lie on each other: nothing is glued there, so it opens.
    pages[page("handle-a")].corners.slice(0, -1).forEach((_, i) => flap("handle-a", i, "none"));
  }
}

/** The net of a carton of `style`, `size` mm wide, deep and high, its ends as the style has them unless said otherwise. */
export function cartonNet(style: CartonStyle, size: Size, options: Partial<Pick<Carton, "top" | "bottom">> & { id?: string } = {}): CustomNet {
  const { id = "o", ...ends } = options;
  return layCarton({ ...newCarton(style, id, size), ...ends });
}
