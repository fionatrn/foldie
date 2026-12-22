import { readFileSync } from "node:fs";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { finishedTemplate } from "@/lib/finish";
import type { NetTemplate, Vec2 } from "@/lib/net";
import { setEdgeLength } from "@/lib/lengths";
import { cubeCustomNet, emptyCustomNet, type CustomNet } from "@/lib/templates";
import { PrintSheet } from "./PrintSheet";

const cube = finishedTemplate(cubeCustomNet(), { tabs: [], sides: {} });

describe("PrintSheet", () => {
  it("prints the folds faint and thin: black at 15 %, finer than the cuts", () => {
    const { container } = render(<PrintSheet net={cube} design={{}} />);
    const fold = container.querySelector("[data-fold]")!;
    const cut = container.querySelector("[data-edge]:not([data-fold])")!;
    expect(fold).toHaveAttribute("stroke", "#000000");
    expect(fold).toHaveAttribute("stroke-opacity", "0.15");
    expect(Number(fold.getAttribute("stroke-width"))).toBeLessThan(Number(cut.getAttribute("stroke-width")));
  });

  it("prints no folds at all when no creases are asked for, the cuts staying", () => {
    const { container } = render(<PrintSheet net={cube} design={{}} noCreases />);
    expect(container.querySelector("[data-fold]")).toBeNull();
    expect(container.querySelector("[data-edge]")).not.toBeNull();
  });
});

/** Lone cards w × h mm, each a piece of its own. */
const cards = (...sizes: [number, number][]): NetTemplate => ({
  slug: "cards",
  name: "Cards",
  blurb: "",
  root: "c0",
  tabs: [],
  faces: sizes.map(([w, h], i) => ({ id: `c${i}`, name: `Card ${i}`, points: [[i * 300, 0], [i * 300 + w, 0], [i * 300 + w, h], [i * 300, h]] as Vec2[] })),
});

describe("PrintSheet, a net in pieces", () => {
  it("prints each piece once, whole, on as many sheets as the pieces need", () => {
    const { container } = render(<PrintSheet net={cards([170, 200], [150, 150], [20, 20])} design={{}} />);
    const sheets = [...container.querySelectorAll("svg[data-sheet]")];
    expect(sheets).toHaveLength(2);
    for (const id of ["c0", "c1", "c2"]) expect(container.querySelectorAll(`[data-face="${id}"]`)).toHaveLength(1);
    // Each sheet is the paper's printable area, in mm.
    expect(sheets[0]).toHaveAttribute("width", "194mm");
  });

  it("puts a sheet break between sheets, none after the last", () => {
    const { container } = render(<PrintSheet net={cards([170, 200], [150, 150])} design={{}} />);
    const pages = [...container.querySelectorAll<HTMLElement>("[data-sheet-page]")];
    expect(pages.map((p) => p.style.breakAfter)).toEqual(["page", ""]);
  });
});

describe("PrintSheet, at 100 %", () => {
  it("prints an edge exactly as long as the editor says", () => {
    const one = emptyCustomNet();
    const long = setEdgeLength(one, one.root, 0, 75) as CustomNet;
    const { container } = render(<PrintSheet net={finishedTemplate(long, { tabs: [], sides: {} })} design={{}} />);
    const svg = container.querySelector("svg")!;
    const [, , across, down] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    // One unit of the drawing is one mm on paper, across and down.
    expect(svg.getAttribute("width")).toMatch(/mm$/);
    expect(parseFloat(svg.getAttribute("width")!) / across).toBeCloseTo(1, 5);
    expect(parseFloat(svg.getAttribute("height")!) / down).toBeCloseTo(1, 5);
    const length = (edge: number) => {
      const line = container.querySelector(`[data-edge="${one.root}:${edge}"]`)!;
      const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) => Number(line.getAttribute(k)));
      return Math.hypot(x2 - x1, y2 - y1);
    };
    expect([0, 1, 2, 3].map((e) => Math.round(length(e) * 100) / 100)).toEqual([75, 55.9, 50, 50]);
  });
});

describe("the print sheet on paper", () => {
  it("is not shrunk with the interface: the zoom of wide screens is for screens only", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    // The media query each `zoom:` on the whole page stands in.
    const queries = [...css.matchAll(/@media ([^{]+)\{\s*:root \{[^}]*\bzoom: var\(--zoom\)/g)].map((m) => m[1].trim());
    expect(queries).toEqual(["screen and (min-width: 640px)"]);
  });
});
