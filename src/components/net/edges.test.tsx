import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { finishedTemplate } from "@/lib/finish";
import { cubeCustomNet } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

// Page 1 of the cube, its top edge (edge 0) cut, with a thumb notch in it.
const cube = finishedTemplate(cubeCustomNet(), { tabs: [], sides: {}, profiles: [{ face: "c2_1", edge: 0, profile: "thumb" }] });

describe("edge profiles on the flat net", () => {
  it("are cut on the print sheet in the cut's ink, solid, in place of the straight edge", () => {
    const { container } = render(<NetSvg net={cube} design={{}} idPrefix="t" print />);
    const edge = container.querySelector(`[data-edge="c2_1:0"]`)!;
    expect(edge.tagName).toBe("polyline");
    expect(edge).toHaveAttribute("data-profile", "thumb");
    expect(edge).toHaveAttribute("stroke", "#3A3836");
    expect(edge).not.toHaveAttribute("stroke-dasharray");
    // A straight edge stays a line.
    expect(container.querySelector(`[data-edge="c2_1:1"]`)!.tagName).toBe("line");
  });

  it("leave the notch open in the page's art", () => {
    const { container } = render(<NetSvg net={cube} design={{}} idPrefix="t" />);
    const clip = container.querySelector(`clipPath#t-c2_1 path`)!.getAttribute("d")!;
    // The notch's deepest point, 7.5 mm in from the top edge at its middle.
    expect(clip).toMatch(/125(\.0+)?,57\.5/);
  });
});

describe("edge profiles on the folded shape", () => {
  it("draw the side's outline with the notch in it", () => {
    const { container } = render(<FoldedSvg net={cube} design={{}} idPrefix="f" />);
    const side = container.querySelector(`[data-side="c2_1"]`)!;
    expect(side.querySelector("[data-outline]")).not.toBeNull();
    const clipped = [...side.querySelectorAll<HTMLElement>("div")].map((d) => d.getAttribute("style") ?? "").filter((s) => s.includes("clip-path"));
    expect(clipped.length).toBeGreaterThan(0);
  });
});
