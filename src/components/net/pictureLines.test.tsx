import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PATTERNS, type Design, type FaceElement, type PatternId } from "@/lib/design";
import { LABELS } from "@/lib/labels";
import { SHAPES } from "@/lib/shapes";
import { STICKERS } from "@/lib/stickers";
import { getTemplate } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

// A side's picture (its colour, photo, text) is laid on the folded shape by a CSS matrix3d. Some graphics cards draw a
// stroked line in such a picture as a hairline, now and then, as the shape turns. So no line may be in one: each is set in
// perspective by itself, in the screen's own drawing. This holds for whatever is added to these lists later.

const cube = getTemplate("cube")!;
const at = { id: "e", x: 0, y: 0, w: 20, h: 16, rotate: 10 };
const page = (pattern: PatternId, elements: FaceElement[] = [], more = {}): Design => ({ front: { fill: "#83522F", pattern, elements, ...more } });
const folded = (design: Design, progress = 1) => render(<FoldedSvg net={cube} design={design} progress={progress} idPrefix="f" />).container.querySelector('[data-side="front"]')!;

/** What is stroked in a side's picture, by its own stroke or one it takes on. */
const strokedInPicture = (side: Element) =>
  [...side.querySelectorAll("svg[width] :is(path, line, rect, circle, ellipse, polygon, polyline, text)")].filter((el) => {
    const stroke = el.closest("[stroke]")?.getAttribute("stroke");
    return stroke && stroke !== "none";
  });

describe("no line lies in a side's picture on the folded shape", () => {
  it.each(PATTERNS)("the pattern %s", (pattern) => {
    for (const progress of [1, 0.4]) {
      const side = folded(page(pattern), progress);
      expect(strokedInPicture(side)).toEqual([]);
      expect(side.querySelectorAll("svg[width] [data-pattern]")).toHaveLength(0);
      expect(side.querySelectorAll("[data-pattern]").length > 0).toBe(pattern !== "none");
    }
  });

  it("any sticker, text sticker or shape", () => {
    const all: FaceElement[] = [
      ...STICKERS.map((s) => ({ ...at, kind: "sticker" as const, sticker: s.id })),
      ...LABELS.map((l) => ({ ...at, kind: "label" as const, label: l.id, text: "hi" })),
      ...SHAPES.map((s) => ({ ...at, kind: "shape" as const, shape: s.id })),
    ];
    expect(strokedInPicture(folded(page("none", all.map((el, i) => ({ ...el, id: `e${i}` })))))).toEqual([]);
  });
});

describe("a photo between the things on its page", () => {
  const text = { kind: "text" as const, text: "hello", x: 0, y: 0, size: 5, rotate: 0 };
  const things: FaceElement[] = [
    { ...at, id: "a", kind: "shape", shape: "circle", under: true },
    { ...text, id: "b", under: true },
    { ...at, id: "c", kind: "sticker", sticker: "star" },
    { ...text, id: "d", text: "bye" },
  ];
  const order = (side: Element) =>
    [...side.querySelectorAll("[data-ground], [data-pattern], image, text, [data-shape], [data-sticker] path, [data-ink]")]
      .map((e) => (e.tagName === "text" ? e.textContent : e.tagName === "image" ? "photo" : e.hasAttribute("data-ground") ? "colour" : e.hasAttribute("data-pattern") ? "pattern" : e.hasAttribute("data-shape") ? "circle" : "star"))
      .filter((n, i, all) => n !== all[i - 1]);
  const lying = ["circle", "hello", "photo", "star", "bye"];

  it.each(["none", "lattice"] as const)("lies there on the flat net, on paper and on the folded shape, on the pattern %s", (pattern) => {
    const design = page(pattern, things, { image: "data:image/png;base64,AA==" });
    const all = ["colour", ...(pattern === "none" ? [] : ["pattern"]), ...lying];
    expect(order(render(<NetSvg net={cube} design={design} idPrefix="n" />).container.querySelector('[data-face="front"]')!)).toEqual(all);
    expect(order(folded(design))).toEqual(all);
  });
});

describe("a pattern on the folded shape", () => {
  it("lies over the page's colour, under its photo and what is put on it", () => {
    const side = folded(page("lattice", [{ id: "t", kind: "text", text: "hello", x: 0, y: 0, size: 5, rotate: 0 }], { image: "data:image/png;base64,AA==" }));
    const order = [...side.querySelectorAll("[data-ground], [data-pattern], image, text")].map((e) => (e.hasAttribute("data-ground") ? "colour" : e.hasAttribute("data-pattern") ? "pattern" : e.tagName));
    expect(order).toEqual(["colour", "pattern", "image", "text"]);
  });

  it("has lines as wide against a sticker's as on the flat net", () => {
    const design = page("lattice", [{ ...at, rotate: 0, h: 20, kind: "sticker", sticker: "star" }]);
    const width = (root: Element, of: string) => Number(root.querySelector(of)!.closest("[stroke-width]")!.getAttribute("stroke-width"));
    const flat = render(<NetSvg net={cube} design={design} idPrefix="n" />).container.querySelector('[data-face="front"]')!;
    const side = folded(design);
    expect(width(side, "[data-pattern]") / width(side, "[data-ink]")).toBeCloseTo(width(flat, "[data-pattern]") / width(flat, "[data-sticker] path"), 1);
  });
});

it("draws in rounded numbers, the same on the server and in the browser", () => {
  const net = getTemplate("card-deck")!;
  const { container } = render(<FoldedSvg net={net} design={{}} idPrefix="f" />);
  const maps = [...container.innerHTML.matchAll(/matrix3d\(([^)]*)\)/g)].map((m) => m[1]);
  const outlines = [...container.querySelectorAll("polygon[data-outline]")].map((p) => p.getAttribute("points")!);
  expect([maps.length, outlines.length]).not.toContain(0);
  for (const v of [...maps, ...outlines].join(",").split(/[ ,]+/).map(Number)) expect(v).toBe(Math.round(v * 1e10) / 1e10);
});
