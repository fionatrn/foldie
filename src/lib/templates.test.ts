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
  return new Map(
    net.faces.map((f) => [
      f.id,
      f.points.map(([x, y]) => apply(t.get(f.id)!, [x, y, 0])),
    ]),
  );
}

/** The box the pages that are not flaps make, folded: lowest and highest x, y and z. */
function hull(pages: Map<string, Vec3[]>) {
  const pts = [...pages].filter(([id]) => !isFlap(id)).flatMap(([, p]) => p);
  return [0, 1, 2].map((i) => [
    Math.min(...pts.map((p) => p[i])),
    Math.max(...pts.map((p) => p[i])),
  ]);
}

/** Checks the template `slug` folds into a closed box, lid opposite base and every flap inside; its width, depth and height. */
function foldsShut(slug: string) {
  const pages = folded(slug);
  const box = hull(pages);
  const size = box.map(([lo, hi]) => hi - lo);
  const zs = (id: string) => pages.get(id)!.map((p) => p[2]);
  for (const z of zs("base")) expect(z).toBeCloseTo(0);
  for (const z of zs("lid")) expect(Math.abs(z)).toBeCloseTo(size[2]);
  // Lock nubs go on through their slots in the base, no further than they are deep.
  const through = (id: string) =>
    getTemplate(slug)!.tabs.some((t) => t.lock && id === flapId(t.face, t.edge))
      ? 4
      : 0;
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
    expect(kinds).toEqual([
      "dust",
      "dust",
      "dust",
      "dust",
      "glue",
      "tuck",
      "tuck",
    ]);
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
    expect(heart().windows?.map((w) => [w.face, w.shape])).toEqual([
      ["lid", "heart"],
    ]);
    expect(
      heart().tabs.find((t) => t.face === "lid" && t.kind === "tuck"),
    ).toBeDefined();
    expect(heart().profiles?.map((p) => p.profile)).toEqual(["thumb"]);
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
    expect(cake().windows?.map((w) => [w.face, w.shape])).toEqual([
      ["lid", "rounded"],
    ]);
    const lid = cake().faces.find((f) => f.id === "lid")!;
    const back = cake().faces.find((f) => f.id === "back")!;
    const shared = lid.points.filter(([x, y]) =>
      back.points.some(([u, v]) => u === x && v === y),
    );
    expect(shared).toHaveLength(2);
    expect(
      cake().tabs.find((t) => t.face === "lid" && t.kind === "tuck"),
    ).toBeDefined();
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
        expect(
          fitsOn(w, t.faces.find((f) => f.id === w.face)!),
          `${t.slug} ${w.id}`,
        ).toBe(true);
  });
});

describe("the example designs", () => {
  it("dress every page of every built-in template", () => {
    for (const t of TEMPLATES)
      expect(Object.keys(EXAMPLE_DESIGNS[t.slug] ?? {}).sort(), t.slug).toEqual(
        t.faces.map((f) => f.id).sort(),
      );
  });

  it("decorate the boxes with the stickers drawn for them", () => {
    const stickers = (slug: string) =>
      Object.values(EXAMPLE_DESIGNS[slug]).flatMap((f) =>
        f.elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker] : [])),
      );
    expect(stickers("tea-box")).toEqual(
      expect.arrayContaining(["teacup", "blossom", "sprig"]),
    );
    expect(stickers("heart-box")).toEqual(
      expect.arrayContaining(["heart", "bow"]),
    );
    expect(stickers("cake-box")).toEqual(
      expect.arrayContaining(["cake", "cherries"]),
    );
  });

  it("keep every sticker and text within its page", () => {
    for (const t of TEMPLATES)
      for (const face of t.faces) {
        const { w, h } = artFrame(face);
        for (const el of EXAMPLE_DESIGNS[t.slug]?.[face.id]?.elements ?? []) {
          const box = elementBox(el);
          expect(
            Math.abs(el.x) + box.w / 2,
            `${t.slug} ${face.id}`,
          ).toBeLessThanOrEqual(w / 2);
          expect(
            Math.abs(el.y) + box.h / 2,
            `${t.slug} ${face.id}`,
          ).toBeLessThanOrEqual(h / 2);
        }
      }
  });
});
