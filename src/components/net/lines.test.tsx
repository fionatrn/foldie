import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { finishedTemplate } from "@/lib/finish";
import { CREASE_RED, type InnerLine, type LineKind } from "@/lib/lines";
import { cubeCustomNet } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

const line = (kind: LineKind): InnerLine => ({ id: kind, face: "c2_2", kind, a: [110, 125], b: [140, 125] });
const cube = finishedTemplate(cubeCustomNet(), { tabs: [], sides: {}, lines: (["slit", "perforation", "half-cut", "crease"] as const).map(line) });

const printed = (creases?: string) => render(<NetSvg net={cube} design={{}} idPrefix="t" print creases={creases} />).container;
const drawn = (c: HTMLElement, kind: LineKind) => c.querySelector(`[data-line="${kind}"]`)!;

describe("lines inside pages on the print sheet", () => {
  it("draws a slit as a cut: solid, in the cut's ink", () => {
    const slit = drawn(printed(), "slit");
    expect(slit).toHaveAttribute("x1", "110");
    expect(slit).toHaveAttribute("x2", "140");
    expect(slit).toHaveAttribute("stroke", "#3A3836");
    expect(slit).not.toHaveAttribute("stroke-dasharray");
  });

  it("draws perforation and half cut in the cut's ink, each with a dash of its own", () => {
    const c = printed();
    const perf = drawn(c, "perforation");
    const half = drawn(c, "half-cut");
    expect(perf).toHaveAttribute("stroke", "#3A3836");
    expect(half).toHaveAttribute("stroke", "#3A3836");
    expect(perf.getAttribute("stroke-dasharray")).toBeTruthy();
    expect(half.getAttribute("stroke-dasharray")).toBeTruthy();
    expect(perf.getAttribute("stroke-dasharray")).not.toBe(half.getAttribute("stroke-dasharray"));
  });

  it("draws a crease as a fold is drawn", () => {
    const c = printed();
    const fold = c.querySelector("[data-fold]")!;
    const crease = drawn(c, "crease");
    expect(crease.getAttribute("stroke")).toBe(fold.getAttribute("stroke"));
    expect(crease.getAttribute("stroke-dasharray")).toBe(fold.getAttribute("stroke-dasharray"));
  });

  it("prints folds and creases in a second colour when asked, the cuts staying in ink", () => {
    const c = printed(CREASE_RED);
    expect(c.querySelector("[data-fold]")).toHaveAttribute("stroke", CREASE_RED);
    expect(drawn(c, "crease")).toHaveAttribute("stroke", CREASE_RED);
    expect(drawn(c, "slit")).toHaveAttribute("stroke", "#3A3836");
    expect(drawn(c, "perforation")).toHaveAttribute("stroke", "#3A3836");
  });
});

describe("lines inside pages on the folded shape", () => {
  it("are drawn on their own side only", () => {
    const { container } = render(<FoldedSvg net={cube} design={{}} idPrefix="f" />);
    expect(container.querySelector(`[data-side="c2_2"] [data-line="slit"]`)).not.toBeNull();
    expect(container.querySelector(`[data-side="c2_1"] [data-line]`)).toBeNull();
  });
});
