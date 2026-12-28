import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BLANK_FACE } from "@/lib/design";
import { finishedTemplate } from "@/lib/finish";
import { cubeCustomNet } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

// The cube with a tuck flap on page 1's top edge and a glue tab on page 5's.
const cube = finishedTemplate(cubeCustomNet(), { tabs: [{ face: "c2_1", edge: 0, kind: "tuck" }, { face: "c1_2", edge: 0 }], sides: {} });

describe("flaps on the flat net", () => {
  it("are cut round their sides in the cut's ink and folded along their base, as a glue tab is", () => {
    const { container } = render(<NetSvg net={cube} design={{}} idPrefix="t" print />);
    const flap = container.querySelector(`[data-flap="c2_1:0"]`)!;
    expect(flap).toHaveAttribute("data-kind", "tuck");
    const sides = flap.querySelector("polyline")!;
    expect(sides).toHaveAttribute("stroke", "#3A3836");
    expect(sides).not.toHaveAttribute("stroke-dasharray");
    expect(container.querySelector(`[data-edge="c2_1:0"]`)).toHaveAttribute("data-fold");
    expect(container.querySelector(`[data-flap="c1_2:0"]`)).toHaveAttribute("data-kind", "glue");
  });

  it("take their page's colour, so a printed box is printed on its flaps too", () => {
    const design = { c2_1: { ...BLANK_FACE, fill: "#B5D99C" } };
    const { container } = render(<NetSvg net={cube} design={design} idPrefix="t" print />);
    expect(container.querySelector(`[data-flap="c2_1:0"] polygon[fill="#B5D99C"]`)).not.toBeNull();
  });

  it("glue tabs too take their own page's background: its colour and its pattern", () => {
    const design = { c1_2: { ...BLANK_FACE, fill: "#F6C1CC", pattern: "dots" as const } };
    const { container } = render(<NetSvg net={cube} design={design} idPrefix="t" print />);
    const tab = container.querySelector(`[data-flap="c1_2:0"]`)!;
    expect(tab.querySelector(`polygon[fill="#F6C1CC"]`)).not.toBeNull();
    expect(tab.querySelectorAll("[data-pattern]").length).toBeGreaterThan(0);
    expect(container.querySelector(`[data-flap="c2_1:0"] polygon[fill="#F6C1CC"]`)).toBeNull();
  });
});

describe("flaps on the folded shape", () => {
  it("fold in as sides of their own; glue tabs do not show", () => {
    const { container } = render(<FoldedSvg net={cube} design={{}} idPrefix="f" />);
    expect(container.querySelector(`[data-side="c2_1~0"]`)).not.toBeNull();
    expect(container.querySelector(`[data-side="c1_2~0"]`)).toBeNull();
  });
});
