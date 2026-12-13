import { describe, expect, it } from "vitest";
import { flapId, isFlap, lockSlots, withFlaps } from "./flaps";
import { elementBox } from "./elements";
import { apply, artFrame, foldTransforms, netBounds, type Vec3 } from "./net";
import { fitsOn } from "./windows";
import { EXAMPLE_DESIGNS, getTemplate, TEMPLATES } from "./templates";

/** Every page of the template `slug`, flaps included, folded up: its corners in space, by page. */
function folded(slug: string) {
  const net = withFlaps(getTemplate(slug)!);
  const t = foldTransforms(net, 1);
  return new Map(net.faces.map((f) => [f.id, f.points.map(([x, y]) => apply(t.get(f.id)!, [x, y, 0]))]));
}

/** The box the pages that are not flaps make, folded: lowest and highest x, y and z. */
function hull(pages: Map<string, Vec3[]>, outside: string[] = []) {
  const pts = [...pages].filter(([id]) => !isFlap(id) && !outside.includes(id)).flatMap(([, p]) => p);
  return [0, 1, 2].map((i) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))]);
}

/**
 * Checks the template `slug` folds into a closed box, lid opposite base and every flap inside; its width, depth and height.
 * The pages in `outside` (an awning, a hang tab) stand out of the box and are left out of it.
 */
function foldsShut(slug: string, outside: string[] = []) {
  const pages = folded(slug);
  const box = hull(pages, outside);
  const size = box.map(([lo, hi]) => hi - lo);
  const zs = (id: string) => pages.get(id)!.map((p) => p[2]);
  for (const z of zs("base")) expect(z).toBeCloseTo(0);
  for (const z of zs("lid")) expect(Math.abs(z)).toBeCloseTo(size[2]);
  // Lock nubs go on through their slots in the base, no further than they are deep.
  const through = (id: string) =>
    getTemplate(slug)!.tabs.some((t) => t.lock && id === flapId(t.face, t.edge)) ? 4 : 0;
  for (const [id, pts] of pages)
    if (isFlap(id))
      for (const p of pts)
        for (const i of [0, 1, 2]) {
          const play = i === 2 ? 0.5 + through(id) : 0.5;
          expect(p[i], id).toBeGreaterThan(box[i][0] - play);
          expect(p[i], id).toBeLessThan(box[i][1] + play);
        }
  return size;
}

/** Whether the template `slug`, flaps and all, fits on an A4 sheet inside a printer's margins. */
function fitsA4(slug: string) {
  const b = netBounds(getTemplate(slug)!);
  return Math.max(b.w, b.h) < 277 && Math.min(b.w, b.h) < 190;
}

describe("the tea box", () => {
  it("is a tall box closed with a tuck flap at each end, dust flaps under them, and a glue tab down one side", () => {
    const tea = getTemplate("tea-box")!;
    expect(tea).toBeDefined();
    const kinds = tea.tabs.map((t) => t.kind ?? "glue").sort();
    expect(kinds).toEqual(["dust", "dust", "dust", "dust", "glue", "tuck", "tuck"]);
  });

  it("folds shut: the lid opposite the base, every flap inside the box", () => {
    const [w, d, h] = foldsShut("tea-box");
    // Taller than it is wide or deep, as tea boxes are.
    expect(h).toBeGreaterThan(Math.max(w, d));
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("tea-box")).toBe(true);
  });
});

describe("the heart box", () => {
  const heart = () => getTemplate("heart-box")!;

  it("is a tray with a heart window in its lid, a tuck flap to close it and a thumb notch to open it", () => {
    expect(heart().windows?.map((w) => [w.face, w.shape])).toEqual([["lid", "heart"]]);
    expect(heart().tabs.find((t) => t.face === "lid" && t.kind === "tuck")).toBeDefined();
    expect(heart().profiles?.map((p) => p.profile)).toEqual(["thumb"]);
  });

  it("is cut as on the reference: square ears on the side walls, tapered flaps on the lid, a big heart pointing to the tuck", () => {
    const tabs = heart().tabs;
    for (const side of ["left", "right"]) {
      const ears = tabs.filter((t) => t.face === side && t.kind === "dust");
      expect(ears.map((t) => t.shape)).toEqual(["square", "square"]);
    }
    expect(tabs.filter((t) => t.face === "lid").map((t) => t.shape)).toEqual(["taper", "taper", "taper"]);
    const [win] = heart().windows!;
    const lid = heart().faces.find((f) => f.id === "lid")!;
    expect(win.w).toBeGreaterThan(
      0.7 * (Math.max(...lid.points.map((p) => p[0])) - Math.min(...lid.points.map((p) => p[0]))),
    );
    // The heart's tip points at the lid's tuck flap, its far edge to the left.
    expect(win.rotate).toBe(90);
  });

  it("has double walls front and back, held by lock tabs in slots in the base", () => {
    const walls = heart().tabs.filter((t) => t.kind === "wall");
    expect(walls.map((t) => [t.face, t.lock])).toEqual([
      ["front", true],
      ["back", true],
    ]);
    const slots = lockSlots(heart());
    expect(slots).toHaveLength(4);
    for (const s of slots) expect(s.face).toBe("base");
  });

  it("folds shut, flatter than it is wide", () => {
    const [w, d, h] = foldsShut("heart-box");
    expect(h).toBeLessThan(Math.min(w, d));
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("heart-box")).toBe(true);
  });
});

describe("the cake box", () => {
  const cake = () => getTemplate("cake-box")!;

  it("has a window in its lid, which hangs off the back wall and tucks in at the front", () => {
    expect(cake().windows?.map((w) => [w.face, w.shape])).toEqual([["lid", "rounded"]]);
    const lid = cake().faces.find((f) => f.id === "lid")!;
    const back = cake().faces.find((f) => f.id === "back")!;
    const shared = lid.points.filter(([x, y]) => back.points.some(([u, v]) => u === x && v === y));
    expect(shared).toHaveLength(2);
    expect(cake().tabs.find((t) => t.face === "lid" && t.kind === "tuck")).toBeDefined();
  });

  it("folds shut, square and low", () => {
    const [w, d, h] = foldsShut("cake-box");
    expect(w).toBeCloseTo(d);
    expect(h).toBeLessThan(w);
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("cake-box")).toBe(true);
  });
});

describe("the built-in templates", () => {
  it("cut each window out of its own page, clear of the page's edges", () => {
    for (const t of TEMPLATES)
      for (const w of t.windows ?? [])
        expect(fitsOn(w, t.faces.find((f) => f.id === w.face)!), `${t.slug} ${w.id}`).toBe(true);
  });
});

describe("the example designs", () => {
  it("dress every page of every built-in template", () => {
    for (const t of TEMPLATES)
      expect(Object.keys(EXAMPLE_DESIGNS[t.slug] ?? {}).sort(), t.slug).toEqual(t.faces.map((f) => f.id).sort());
  });

  it("decorate the boxes with the stickers drawn for them", () => {
    const stickers = (slug: string) =>
      Object.values(EXAMPLE_DESIGNS[slug]).flatMap((f) =>
        f.elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker] : [])),
      );
    expect(stickers("tea-box")).toEqual(expect.arrayContaining(["teacup", "blossom", "sprig", "fern"]));
    expect(stickers("heart-box")).toEqual(expect.arrayContaining(["bow", "moon", "sparkle", "wreath"]));
    expect(stickers("cake-box")).toEqual(expect.arrayContaining(["cake", "cherries"]));
    expect(stickers("cake-slice")).toEqual(expect.arrayContaining(["layers", "frame", "wreath"]));
    expect(stickers("carry-box")).toEqual(expect.arrayContaining(["fern", "mushroom", "berries", "clover", "leaf"]));
    expect(stickers("display-box")).toEqual(expect.arrayContaining(["moon", "bow", "sparkle"]));
    expect(stickers("shop-box")).toEqual(expect.arrayContaining(["cherries", "cake"]));
  });

  it("stretch the cake layers along the slice's side walls", () => {
    for (const side of ["left", "right"]) {
      const [layers] = EXAMPLE_DESIGNS["cake-slice"][side].elements.filter(
        (e) => e.kind === "sticker" && e.sticker === "layers",
      );
      const face = getTemplate("cake-slice")!.faces.find((f) => f.id === side)!;
      expect(elementBox(layers).w).toBeGreaterThan(artFrame(face).w * 0.9);
    }
  });

  it("keep every sticker and text within its page", () => {
    for (const t of TEMPLATES)
      for (const face of t.faces) {
        const { w, h } = artFrame(face);
        for (const el of EXAMPLE_DESIGNS[t.slug]?.[face.id]?.elements ?? []) {
          const box = elementBox(el);
          expect(Math.abs(el.x) + box.w / 2, `${t.slug} ${face.id}`).toBeLessThanOrEqual(w / 2);
          expect(Math.abs(el.y) + box.h / 2, `${t.slug} ${face.id}`).toBeLessThanOrEqual(h / 2);
        }
      }
  });
});

describe("the cake slice", () => {
  const slice = () => getTemplate("cake-slice")!;

  it("is a wedge: a triangle top and bottom, a wall down each long side and across the back", () => {
    const tri = slice()
      .faces.filter((f) => f.points.length === 3)
      .map((f) => f.id);
    expect(tri.sort()).toEqual(["base", "lid"]);
    expect(slice().faces).toHaveLength(5);
  });

  it("opens at the back: the back wall closes with a tuck flap under the lid", () => {
    expect(slice().tabs.find((t) => t.face === "back" && t.kind === "tuck")).toBeDefined();
  });

  it("folds shut, its walls standing straight up round the wedge", () => {
    const [, , h] = foldsShut("cake-slice");
    expect(h).toBeGreaterThan(20);
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("cake-slice")).toBe(true);
  });
});

describe("the carry box", () => {
  const carry = () => getTemplate("carry-box")!;

  it("is a gable box: a roof sloping up from each long wall to a handle with a hole in it", () => {
    const roofs = carry().faces.filter((f) => f.id.startsWith("roof"));
    expect(roofs).toHaveLength(2);
    expect(
      carry()
        .windows?.map((w) => [w.face, w.shape])
        .sort(),
    ).toEqual([
      ["handle-left", "rounded"],
      ["handle-right", "rounded"],
    ]);
  });

  it("folds its two handles up back to back over the ridge, their holes in line", () => {
    const pages = folded("carry-box");
    const box = hull(pages, ["handle-left", "handle-right"]);
    // Pages fold away from you, to less z: the box's top is its least z.
    const top = box[2][0];
    for (const id of ["handle-left", "handle-right"]) {
      const pts = pages.get(id)!;
      // Standing straight up: one x for all its corners, the ridge's, and reaching above the box.
      const xs = pts.map((p) => p[0]);
      expect(Math.max(...xs) - Math.min(...xs), id).toBeLessThan(0.01);
      expect(Math.min(...pts.map((p) => p[2])), id).toBeLessThan(top - 10);
    }
    // Back to back: no further apart than two thicknesses of card.
    expect(Math.abs(pages.get("handle-left")![0][0] - pages.get("handle-right")![0][0])).toBeLessThan(1);
    const t = foldTransforms(withFlaps(carry()), 1);
    const [l, r] = ["handle-left", "handle-right"].map((id) => {
      const w = carry().windows!.find((x) => x.face === id)!;
      return apply(t.get(id)!, [w.x, w.y, 0]);
    });
    expect(Math.hypot(l[0] - r[0], l[1] - r[1], l[2] - r[2])).toBeLessThan(1);
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("carry-box")).toBe(true);
  });
});

describe("the display box", () => {
  const show = () => getTemplate("display-box")!;

  it("has an arched window in its front, and closes at the back with a tuck flap", () => {
    expect(show().windows?.map((w) => [w.face, w.shape])).toEqual([["front", "arch"]]);
    expect(show().tabs.find((t) => t.face === "back" && t.kind === "tuck")).toBeDefined();
  });

  it("folds shut, taller than it is wide", () => {
    const [w, , h] = foldsShut("display-box");
    expect(h).toBeGreaterThan(w);
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("display-box")).toBe(true);
  });
});

describe("the shop box", () => {
  const shop = () => getTemplate("shop-box")!;

  it("has a window in its front and an awning with a scalloped hem over it", () => {
    expect(shop().windows?.map((w) => w.face)).toEqual(["front"]);
    expect(shop().profiles).toEqual(
      expect.arrayContaining([expect.objectContaining({ face: "awning", profile: "wave" })]),
    );
  });

  it("folds shut, the awning sloping out and down over the front from the lid's edge, its printed side up", () => {
    const [, , h] = foldsShut("shop-box", ["awning"]);
    const pages = folded("shop-box");
    const box = hull(pages, ["awning"]);
    // The front faces you along y: its corners share the box's least y.
    const front = box[1][0];
    const awning = pages.get("awning")!;
    expect(Math.min(...awning.map((p) => p[1]))).toBeLessThan(front - 5);
    const zs = awning.map((p) => Math.abs(p[2]));
    expect(Math.max(...zs)).toBeCloseTo(h);
    expect(Math.min(...zs)).toBeLessThan(h - 5);
    // The printed side faces +z on the flat net; folded, the awning's faces up (less z) and out (less y).
    const t = foldTransforms(withFlaps(shop()), 1).get("awning")!;
    const [o, n] = [apply(t, [0, 0, 0]), apply(t, [0, 0, 1])];
    expect(n[2] - o[2]).toBeLessThan(0);
    expect(n[1] - o[1]).toBeLessThan(0);
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("shop-box")).toBe(true);
  });
});
