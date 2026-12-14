import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Design, FaceElement } from "@/lib/design";
import { getTemplate } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

const cube = getTemplate("cube")!;
const star: FaceElement = { id: "st", kind: "sticker", sticker: "star", x: 0, y: 0, w: 20, h: 20, rotate: 0 };
const tag: FaceElement = { id: "lb", kind: "label", label: "tag", text: "", x: 0, y: 0, w: 30, h: 14, rotate: 0 };
const circle: FaceElement = { id: "ci", kind: "shape", shape: "circle", x: 0, y: 0, w: 24, h: 24, rotate: 0, filled: true, fill: "#F4B6C4" };
const words: FaceElement = { id: "tx", kind: "text", text: "hello", x: 0, y: 0, size: 5, rotate: 0 };
const page = (...elements: FaceElement[]): Design => ({ front: { fill: "#FFFFFF", pattern: "none", elements } });

/** What is drawn on the front, bottom up: each sticker's or label's line, shape and text, named by what it is. */
function drawnOrder(container: HTMLElement, root: string) {
  const side = container.querySelector(root)!;
  return [...side.querySelectorAll("[data-ink], [data-shape], text")]
    .map((e) => e.getAttribute("data-ink") ?? e.getAttribute("data-shape") ?? e.textContent)
    // A sticker's or label's line is drawn as a few paths; one name for them.
    .filter((name, i, all) => name !== all[i - 1]);
}

describe("the layers on the folded shape, across kinds", () => {
  const folded = (design: Design) => drawnOrder(render(<FoldedSvg net={cube} design={design} idPrefix="f" />).container, '[data-side="front"]');

  it("puts a shape brought in front of a sticker over the sticker's line", () => {
    expect(folded(page(star, circle))).toEqual(["star", "circle"]);
  });

  it("puts a text brought in front of a sticker or a text sticker over its line", () => {
    expect(folded(page(star, tag, words))).toEqual(["star", "tag", "hello"]);
  });

  it("keeps a shape or text sent behind a sticker under its line", () => {
    expect(folded(page(circle, words, star))).toEqual(["circle", "hello", "star"]);
  });

  it("lays every kind in the order the page has them, mixed every way", () => {
    expect(folded(page(words, star, circle, tag))).toEqual(["hello", "star", "circle", "tag"]);
  });
});

describe("the layers on the flat net and the print sheet, across kinds", () => {
  it("draws every kind in the order the page has them", () => {
    for (const print of [false, true]) {
      const { container, unmount } = render(<NetSvg net={cube} design={page(words, star, circle)} idPrefix="n" print={print} />);
      const side = container.querySelector('[data-face="front"]')!;
      const order = [...side.querySelectorAll("text, [data-shape], [data-sticker]")].map((e) => e.getAttribute("data-shape") ?? e.getAttribute("data-sticker") ?? e.textContent);
      expect(order).toEqual(["hello", "star", "circle"]);
      unmount();
    }
  });
});
