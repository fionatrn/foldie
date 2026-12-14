import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { finishedTemplate } from "@/lib/finish";
import { CREASE_RED } from "@/lib/lines";
import type { NetTemplate, Vec2 } from "@/lib/net";
import { cubeCustomNet } from "@/lib/templates";
import { PrintSheet } from "./PrintSheet";

const cube = finishedTemplate(cubeCustomNet(), { tabs: [], sides: {} });

describe("PrintSheet", () => {
  it("prints the folds in the fold's blue", () => {
    const { container } = render(<PrintSheet net={cube} design={{}} />);
    expect(container.querySelector("[data-fold]")).toHaveAttribute("stroke", "#6A83A3");
  });

  it("prints the folds in red when the creases are asked for apart", () => {
    const { container } = render(<PrintSheet net={cube} design={{}} redCreases />);
    expect(container.querySelector("[data-fold]")).toHaveAttribute("stroke", CREASE_RED);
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
