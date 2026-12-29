import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { flapId, flapPolygons, isFlap, withFlaps } from "./flaps";
import { elementBox, photoBox } from "./elements";
import { apply, artFrame, classifyEdges, foldTransforms, netBounds, tabOf, type Vec3 } from "./net";
import { fitsOn } from "./windows";
import { AWNING_STRIPE } from "./design";
import { STICKERS } from "./stickers";
import { EXAMPLE_DESIGNS, getTemplate, overlap, TEMPLATES } from "./templates";

/** How far down its grid each point of the beads sticker lies. */
const BEAD_FEET = STICKERS.find((s) => s.id === "beads")!.paths.flatMap((d) => (d.match(/-?\d*\.?\d+/g) ?? []).map(Number).filter((_, i) => i % 2 === 1));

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

describe("the classic box", () => {
  it("is a tall box closed with a tuck flap at each end, dust flaps under them, and a glue tab down one side", () => {
    const box = getTemplate("tea-box")!;
    expect(box).toBeDefined();
    const kinds = box.tabs.map((t) => t.kind ?? "glue").sort();
    expect(kinds).toEqual(TUCK_END);
  });

  it("folds shut: the lid opposite the base, every flap inside the box", () => {
    const [w, d, h] = foldsShut("tea-box");
    // Taller than it is wide or deep.
    expect(h).toBeGreaterThan(Math.max(w, d));
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("tea-box")).toBe(true);
  });
});

/** The classic box's flaps, by kind: a tuck flap at each end, dust flaps under them, a glue tab down one side. */
const TUCK_END = ["dust", "dust", "dust", "dust", "glue", "tuck", "tuck"];
const kinds = (slug: string) =>
  getTemplate(slug)!
    .tabs.map((t) => t.kind ?? "glue")
    .sort();

describe("the heart box", () => {
  it("is made as the classic box is, with an upright heart cut out of its front", () => {
    const heart = getTemplate("heart-box")!;
    expect(kinds("heart-box")).toEqual(TUCK_END);
    const front = heart.faces.find((f) => f.id === "front")!;
    expect(heart.windows?.map((w) => [w.face, w.shape, w.rotate])).toEqual([["front", "heart", front.upright ?? 0]]);
  });

  it("folds shut", () => {
    foldsShut("heart-box");
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("heart-box")).toBe(true);
  });
});

describe("the display box", () => {
  it("is made as the classic box is, with an arched window in its front", () => {
    expect(kinds("display-box")).toEqual(TUCK_END);
    expect(getTemplate("display-box")!.windows?.map((w) => [w.face, w.shape])).toEqual([["front", "arch"]]);
  });

  it("folds shut, taller than it is wide", () => {
    const [w, , h] = foldsShut("display-box");
    expect(h).toBeGreaterThan(w);
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("display-box")).toBe(true);
  });
});

describe("the cosmetic box", () => {
  const cosmetic = () => getTemplate("cosmetic-box")!;

  it("is made as the classic box is, 40 × 40 × 115 mm, with a thumb notch at the top of its back to open it by", () => {
    expect(cosmetic()).toBeDefined();
    expect(kinds("cosmetic-box")).toEqual(TUCK_END);
    expect(foldsShut("cosmetic-box").map((v) => Math.round(v))).toEqual([40, 40, 115]);
    expect(cosmetic().profiles).toEqual([{ face: "back", edge: 0, profile: "thumb" }]);
  });

  it("has its lid and its base both on the front, which faces you, the notch behind", () => {
    const hangsOn = (id: string) => classifyEdges(cosmetic()).flatMap((e) => (e.kind !== "fold" || !e.other ? [] : e.face === id ? [e.other.face] : e.other.face === id ? [e.face] : []));
    expect([...new Set([...hangsOn("lid"), ...hangsOn("base")])]).toEqual(["front"]);
    const pages = folded("cosmetic-box");
    const y = (id: string) => pages.get(id)!.reduce((sum, p) => sum + p[1], 0) / 4;
    expect(y("back") - y("front")).toBeCloseTo(40);
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("cosmetic-box")).toBe(true);
  });
});

describe("the blind box", () => {
  const mystery = () => getTemplate("mystery-box")!;
  const SIDES = ["back-left", "left", "front", "right", "back-right", "back"];

  it("is called Blind box, under the id it first had, so designs saved on it still open", () => {
    expect(mystery().name).toBe("Blind box");
  });

  it("stands on a hexagon: six walls 30 mm wide and 90 mm tall round it, a lid and a base of six corners", () => {
    expect(mystery()).toBeDefined();
    const corners = Object.fromEntries(mystery().faces.map((f) => [f.id, f.points.length]));
    expect(corners).toEqual({ ...Object.fromEntries(SIDES.map((id) => [id, 4])), lid: 6, base: 6 });
    // A hexagon with 30 mm sides is 60 mm across its corners and 52 mm across its sides.
    expect(foldsShut("mystery-box").map((v) => Math.round(v))).toEqual([60, 52, 90]);
    const pages = folded("mystery-box");
    const middle = (id: string) => pages.get(id)!.reduce(([x, y], p) => [x + p[0] / 4, y + p[1] / 4], [0, 0]);
    const walls = SIDES.map(middle);
    const centre = [0, 1].map((i) => walls.reduce((sum, p) => sum + p[i] / 6, 0));
    for (const p of walls) expect(Math.hypot(p[0] - centre[0], p[1] - centre[1])).toBeCloseTo(26, 0);
    // The front faces you, the back behind it.
    expect(middle("back")[1] - middle("front")[1]).toBeCloseTo(52, 0);
  });

  it("opens at both ends: lid and base hang on the front and tuck in behind the back, over flaps on the walls between", () => {
    const hangsOn = (id: string) => classifyEdges(mystery()).flatMap((e) => (e.kind !== "fold" ? [] : e.face === id ? [e.other!.face] : e.other!.face === id ? [e.face] : []));
    const pages = folded("mystery-box");
    const back = pages.get("back")![0][1];
    for (const id of ["lid", "base"]) {
      expect(hangsOn(id), id).toEqual(["front"]);
      const tuck = mystery().tabs.filter((t) => t.face === id);
      expect(tuck.map((t) => t.kind), id).toEqual(["tuck"]);
      for (const p of pages.get(flapId(id, tuck[0].edge))!) expect(Math.abs(p[1] - back), id).toBeLessThan(0.5);
    }
    const dust = mystery().tabs.filter((t) => t.kind === "dust");
    expect(dust.map((t) => t.face).sort()).toEqual(["back-left", "back-left", "back-right", "back-right", "left", "left", "right", "right"]);
  });

  it("is glued down one side only", () => {
    expect(mystery().tabs.filter((t) => (t.kind ?? "glue") === "glue").map((t) => t.face)).toEqual(["back"]);
  });

  it("lies flat with none of its pages and flaps over another", () => {
    const flat = withFlaps(mystery()).faces;
    flat.forEach((a, i) => flat.slice(i + 1).forEach((b) => expect(overlap(a.points, b.points), `${a.id} ${b.id}`).toBe(false)));
  });

  it("has flaps that lie beside each other under the lid, none over the next", () => {
    const pages = folded("mystery-box");
    const tops = mystery().tabs.filter((t) => t.kind === "dust" && t.edge === 0).map((t) => pages.get(flapId(t.face, t.edge))!.map(([x, y]) => [x, y] as [number, number]));
    expect(tops).toHaveLength(4);
    tops.forEach((a, i) => tops.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("mystery-box")).toBe(true);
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

  it("dress the heart box as Fiona drew it: red and blush, Sweethearts on its front, back and lid, a tag on the back", () => {
    const heart = EXAMPLE_DESIGNS["heart-box"];
    const texts = (face: string) => heart[face].elements.flatMap((e) => (e.kind === "text" ? [e.text] : []));
    expect(["front", "back", "lid"].map((f) => texts(f).includes("Sweethearts"))).toEqual([true, true, true]);
    expect(texts("back")).toEqual(expect.arrayContaining([expect.stringMatching(/^To:/), expect.stringMatching(/^From:/)]));
    expect(texts("front")).toContain("LOVE \nYA");
    expect([heart.lid.fill, heart.base.fill, heart.front.fill, heart.back.fill, heart.left.fill]).toEqual(["#D21C32", "#D21C32", "#FFFFFF", "#FFFFFF", "#F4B6C4"]);
    expect(heart.front.elements.filter((e) => e.kind === "shape" && e.shape === "heart")).toHaveLength(4);
  });

  it("dress the cosmetic box as Fiona drew it: foldie down the front of a lip gloss carton, fading to pink, the way in on the lid", () => {
    const box = EXAMPLE_DESIGNS["cosmetic-box"];
    const texts = (face: string) => box[face].elements.flatMap((e) => (e.kind === "text" ? [e.text.trim()] : []));
    const stickers = (face: string) => box[face].elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker as string] : []));
    expect(texts("front").slice(0, 7)).toEqual(["f", "o", "l", "d", "i", "e", "LIP GLOSS"]);
    expect(texts("lid")).toEqual(["OPEN HERE"]);
    expect([stickers("left"), stickers("right"), stickers("back")]).toEqual([["lip-gloss"], ["coin"], ["barcode"]]);
    for (const wall of ["front", "right", "back", "left"]) expect(box[wall], wall).toMatchObject({ pattern: "fade", fill: "#FBF3F0", patternTurn: -180 });
    expect([box.lid.fill, box.base.fill]).toEqual(["#DC5583", "#FBF3F0"]);
  });

  it("dress the cake box as Fiona drew it: zebra walls between two bands of blue, stars on two of them, Made with Love on a blue lid", () => {
    const box = EXAMPLE_DESIGNS["cake-box"];
    const shapes = (face: string, shape: string) => box[face].elements.filter((e) => e.kind === "shape" && e.shape === shape);
    for (const wall of ["front", "back", "left", "right"]) {
      expect(box[wall], wall).toMatchObject({ pattern: "zebra", fill: "#F3F0E5", inks: ["#3A3836"] });
      expect(shapes(wall, "square"), wall).toHaveLength(2);
    }
    expect(["front", "back", "left", "right", "lid"].map((f) => shapes(f, "star").length)).toEqual([2, 0, 3, 0, 2]);
    // The left wall's stripes lie the other way up, as they were laid on the net.
    expect(box.left.patternTurn).toBe(-180);
    expect(box.lid.elements.flatMap((e) => (e.kind === "text" ? [e.text] : []))).toEqual(["Made with Love"]);
    expect([box.lid.fill, box.base.fill]).toEqual(["#7FF9FF", "#7FF9FF"]);
  });

  it("dress the shop box as Fiona drew it: a candy shop with fawn walls, a pink striped awning, hearts on the back and right, cherries on the right", () => {
    const shop = EXAMPLE_DESIGNS["shop-box"];
    for (const page of ["front", "back", "left", "right", "base"]) expect(shop[page], page).toMatchObject({ pattern: "fawn", fill: "#D1B391" });
    expect(shop.awning).toMatchObject({ pattern: "awning", fill: "#FBDFE5", inks: ["#F4B6C4"] });
    for (const page of ["lid", "awning-left", "awning-right"]) expect(shop[page], page).toMatchObject({ pattern: "none", fill: "#F4B6C4" });
    expect(shop.front.elements.flatMap((e) => (e.kind === "text" ? [e.text] : []))).toEqual(["Candy Shop"]);
    const stickers = (page: string) => shop[page].elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker] : []));
    expect(stickers("back")).toEqual(["heart", "heart"]);
    expect(stickers("right")).toEqual(["cherries", "heart", "heart"]);
    // The band under the awning runs on around the three walls behind it.
    for (const page of ["back", "left", "right"])
      expect(shop[page].elements.filter((e) => e.kind === "shape" && e.shape === "square" && e.fill === "#F4B6C4"), page).toHaveLength(1);
  });

  it("dress the blind box as Fiona drew it: dotted blush, a secret star in front, the six figures to collect beside it", () => {
    const box = EXAMPLE_DESIGNS["mystery-box"];
    const texts = (face: string) => box[face].elements.flatMap((e) => (e.kind === "text" ? [e.text] : []));
    expect(texts("front")).toEqual(["Blind", "Box", "?", "Mini Figure", "Foldie"]);
    expect(texts("left")).toEqual(expect.arrayContaining(["Collect them all!", "1", "2", "3", "4", "5", "6"]));
    expect(box.left.elements.filter((e) => e.kind === "shape" && e.shape === "star")).toHaveLength(7);
    expect(box.back.elements.some((e) => e.kind === "sticker" && e.sticker === "barcode")).toBe(true);
    for (const id of ["back-left", "left", "front", "right", "back-right", "back", "lid"]) expect(box[id], id).toMatchObject({ fill: "#F5CCD5", pattern: "dots", inks: ["#F8E8EB"] });
    expect(box.base).toMatchObject({ fill: "#F4B6C4", pattern: "none" });
  });

  it("dress the display box as Fiona drew it: dusty blue and cream, Foldie on its front and back, stars on the left, three flowers on the right, a moon on the lid", () => {
    const display = EXAMPLE_DESIGNS["display-box"];
    const texts = (page: string) => display[page].elements.flatMap((e) => (e.kind === "text" ? [e.text] : []));
    const stickers = (page: string) => display[page].elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker] : []));
    const shapes = (page: string, shape: string) => display[page].elements.filter((e) => e.kind === "shape" && e.shape === shape);
    for (const page of ["front", "back", "left", "right", "lid", "base"]) {
      expect(display[page], page).toMatchObject({ pattern: "none", fill: "#95ADC6" });
      // A thin cream frame runs round every page but the back; the front's holds its greeting.
      expect(shapes(page, "square").filter((e) => "color" in e && e.color === "#FBF3F0").length > 0, page).toBe(page !== "back");
    }
    expect(texts("front")).toEqual(["oldie", "LATEST COLLECTION", "F", "A GIFT ONLY FOR YOU!"]);
    expect(texts("back")).toEqual(["Foldie"]);
    expect(texts("right")).toEqual(["NATURAL", "PURE", "ORGANIC"]);
    expect(stickers("right")).toEqual(["blossom", "flower", "leaf"]);
    expect(shapes("left", "star")).toHaveLength(7);
    expect(stickers("left")).toEqual(["barcode"]);
    expect(stickers("lid")).toEqual(["moon", "sparkle", "sparkle"]);
  });

  it("dress the little house as a gingerbread house: icing on every wall, a lattice roof, a door in front, a gingerbread man behind", () => {
    const house = EXAMPLE_DESIGNS["little-house"];
    const on = (face: string) => house[face].elements.flatMap((e) => (e.kind === "sticker" ? [e.sticker as string] : []));
    for (const gable of ["front", "back"]) expect(on(gable), gable).toEqual(expect.arrayContaining(["roof-icing", "candy-stripe", "icing"]));
    for (const wall of ["left", "right"]) expect(on(wall), wall).toEqual(expect.arrayContaining(["icing", "sweet-window", "heart-spray"]));
    for (const roof of ["roof-left", "roof-right"]) expect(house[roof].pattern, roof).toBe("lattice");
    expect(on("front")).toEqual(expect.arrayContaining(["sweet-door", "lollipop", "bow", "sparkle", "beads"]));
    expect(on("back")).toEqual(expect.arrayContaining(["gingerbread", "bow", "moon", "candy-cane"]));
    // The snow lies over the beads, the door stands in it.
    expect(on("front").indexOf("beads")).toBeLessThan(on("front").indexOf("icing"));
    expect(on("front").indexOf("sweet-door")).toBeGreaterThan(on("front").indexOf("icing"));
    expect(house.floor.elements).toEqual([]);
  });

  it("keep the gingerbread house's lollipops round", () => {
    const lollies = EXAMPLE_DESIGNS["little-house"].front.elements.filter((e) => e.kind === "sticker" && e.sticker === "lollipop").map(elementBox);
    expect(lollies).toHaveLength(2);
    for (const { w, h } of lollies) expect(w).toBe(h);
  });

  it("run the gingerbread house's icing down both slopes of its gables, eave to eave", () => {
    const front = getTemplate("little-house")!.faces.find((f) => f.id === "front")!;
    const { w, h } = artFrame(front);
    const icing = EXAMPLE_DESIGNS["little-house"].front.elements.find((e) => e.kind === "sticker" && (e.sticker as string) === "roof-icing")!;
    const box = elementBox(icing);
    expect(box.w).toBeCloseTo(w);
    expect(icing.y - box.h / 2).toBeCloseTo(-h / 2);
  });

  it("dress the classic box as Fiona drew it: leopard under deep plum bands all round, plum ends, Foldie on its front, an F on its left", () => {
    const box = EXAMPLE_DESIGNS["tea-box"];
    const texts = (face: string) => box[face].elements.flatMap((e) => (e.kind === "text" ? [e.text] : []));
    expect(["front", "back", "left", "right"].map((f) => [box[f].pattern, box[f].elements.filter((e) => e.kind === "shape" && e.fill === "#631140").length])).toEqual(Array(4).fill(["leopard", 2]));
    expect([box.lid, box.base].map((p) => [p.fill, p.pattern])).toEqual(Array(2).fill(["#631140", "none"]));
    expect(texts("front")).toEqual(["F", "oldie", "better than ever."]);
    expect(texts("left")).toEqual(["F"]);
  });

  it("dress the cake slice as Fiona made it: a strawberry cake in photos, one to a page, that the user can pick, size and take off", () => {
    const slice = EXAMPLE_DESIGNS["cake-slice"];
    for (const [id, page] of Object.entries(slice)) {
      // A picture of the site's own, there to be loaded, and placed by hand on its page.
      expect(page.image, id).toMatch(/^\/examples\/cake-slice\/\w+\.jpg$/);
      expect(existsSync(`public${page.image}`), id).toBe(true);
      expect(page.photo, id).toBeDefined();
      expect(page.elements, id).toEqual([]);
    }
    // Both cut sides show the same picture, the right one mirrored, so the crust is at the back on either.
    expect(slice.left.image).toBe(slice.right.image);
    expect([!!slice.left.photo!.flipX, !!slice.right.photo!.flipX]).toEqual([false, true]);
    expect(new Set([slice.left, slice.back, slice.lid, slice.base].map((p) => p.image)).size).toBe(4);
    // Each in its own proportions: a photo is stretched with its box, which Fiona drew when it was still cut to it.
    const shape: Record<string, number> = { side: 1100 / 619, back: 885 / 657, lid: 825 / 1100, base: 825 / 1100 };
    for (const face of getTemplate("cake-slice")!.faces) {
      const page = slice[face.id];
      const { w, h } = photoBox(page.photo!, artFrame(face));
      expect(w / h, face.id).toBeCloseTo(shape[page.image!.match(/(\w+)\.jpg$/)![1]], 3);
    }
  });

  it("keep every sticker and text within its page", () => {
    // Fiona's designs were drawn by hand in the design zone and are kept as drawn: shapes, bands and lettering run off the edge, a
    // text's box can reach past its words, and the cosmetic box's lip gloss is far slimmer than the square it is drawn in.
    for (const t of TEMPLATES.filter((t) => !["heart-box", "mailer-box", "mystery-box", "cosmetic-box", "cake-box", "shop-box", "display-box", "tea-box"].includes(t.slug)))
      for (const face of t.faces) {
        const { w, h } = artFrame(face);
        for (const el of EXAMPLE_DESIGNS[t.slug]?.[face.id]?.elements ?? []) {
          // One stood on its end takes up its height across the page, and its width up it.
          const size = elementBox(el);
          const box = Math.abs(el.rotate) === 90 ? { w: size.h, h: size.w } : size;
          expect(Math.abs(el.x) + box.w / 2, `${t.slug} ${face.id}`).toBeLessThanOrEqual(w / 2);
          // The beads end a little over their box's foot, which lies past the page's: what is drawn counts.
          const foot = el.kind === "sticker" && el.sticker === "beads" ? (Math.max(...BEAD_FEET) / 32 - 0.5) * box.h : box.h / 2;
          expect(Math.max(el.y + foot, box.h / 2 - el.y), `${t.slug} ${face.id}`).toBeLessThanOrEqual(h / 2);
        }
      }
  });
});

/** The awning and its side walls: they stand out of the box. */
const AWNING = ["awning", "awning-left", "awning-right"];

describe("the shop box", () => {
  const shop = () => getTemplate("shop-box")!;

  it("has a window in its front and an awning with a hem of scallops bulging out, edge to edge, one per stripe", () => {
    expect(shop().windows?.map((w) => w.face)).toEqual(["front"]);
    const awning = shop().faces.find((f) => f.id === "awning")!;
    const lid = shop().faces.find((f) => f.id === "lid")!;
    // The hem is the awning's far side from the lid: on the flat net, above it.
    const top = Math.min(...lid.points.map((p) => p[1]));
    const xs = lid.points.map((p) => p[0]);
    const [left, right] = [Math.min(...xs), Math.max(...xs)];
    const hem = awning.points.filter((p) => p[1] < top - 1);
    const rim = Math.max(...hem.map((p) => p[1]));
    // Bulging out: past the line its scallops meet on, never cut in from it.
    expect(Math.min(...hem.map((p) => p[1]))).toBeLessThan(rim - AWNING_STRIPE * 0.3);
    // The points where scallops meet: on that line, from edge to edge, one stripe apart.
    const meets = hem.filter((p) => Math.abs(p[1] - rim) < 1e-6).map((p) => p[0]);
    expect(Math.min(...meets)).toBeCloseTo(left);
    expect(Math.max(...meets)).toBeCloseTo(right);
    const sorted = [...new Set(meets.map((x) => Math.round(x * 1000) / 1000))].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeCloseTo(AWNING_STRIPE);
    // With a stripe in the middle, as the awning pattern draws one.
    expect((sorted.length - 1) % 2).toBe(1);
  });

  it("folds shut, the awning sloping out and down over the front from the lid's edge, its printed side up", () => {
    const [, , h] = foldsShut("shop-box", AWNING);
    const pages = folded("shop-box");
    const box = hull(pages, AWNING);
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

  it("closes the awning's sides with a wall each, glued to the front by a tab", () => {
    const cheeks = shop().faces.filter((f) => f.id.startsWith("awning-"));
    expect(cheeks.map((f) => f.id).sort()).toEqual(["awning-left", "awning-right"]);
    for (const c of cheeks) expect(shop().tabs.filter((t) => t.face === c.id).map((t) => t.kind ?? "glue"), c.id).toEqual(["glue"]);
    // Folded, each wall stands under the awning's side, its glued edge down the front's corner.
    const pages = folded("shop-box");
    const box = hull(pages, ["awning", "awning-left", "awning-right"]);
    const awning = pages.get("awning")!;
    for (const c of cheeks) {
      const pts = pages.get(c.id)!;
      const xs = pts.map((p) => p[0]);
      expect(Math.max(...xs) - Math.min(...xs), c.id).toBeLessThan(0.01);
      expect([box[0][0], box[0][1]].some((x) => Math.abs(x - xs[0]) < 0.01), c.id).toBe(true);
      // Its corner off the awning lies on the front's plane, below the awning's edge.
      const off = pts.find((p) => !awning.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.01))!;
      expect(off[1], c.id).toBeCloseTo(box[1][0]);
    }
  });

  it("lays every piece out on the flat net without one over another", () => {
    const net = shop();
    const edges = classifyEdges(net);
    const faces = new Map(net.faces.map((f) => [f.id, f]));
    const pieces = [
      ...net.faces.map((f) => f.points),
      ...edges.filter((e) => e.kind === "tab").flatMap((e) => flapPolygons(faces.get(e.face)!, tabOf(net, e), e.a, e.b)),
    ];
    pieces.forEach((a, i) => pieces.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
  });

  it("lies flat on an A4 sheet", () => {
    expect(fitsA4("shop-box")).toBe(true);
  });
});

describe("templates taken off the shelf", () => {
  it("still open designs made from them, but are not offered", () => {
    for (const slug of ["cube", "gift-box", "pyramid", "tent-card"]) {
      expect(getTemplate(slug)?.slug).toBe(slug);
      expect(TEMPLATES.some((t) => t.slug === slug)).toBe(false);
    }
  });
});
