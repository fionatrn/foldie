import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { finishedTemplate } from "@/lib/finish";
import { cubeCustomNet } from "@/lib/templates";
import { windowPath, type Window } from "@/lib/windows";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

const heart: Window = { id: "w1", face: "c2_2", shape: "heart", x: 125, y: 125, w: 20, h: 20, rotate: 0 };
const cube = finishedTemplate(cubeCustomNet(), { tabs: [], sides: {}, windows: [heart] });

describe("windows drawn on the flat net", () => {
  it("are cut lines on the printed sheet: solid, in the cut's ink", () => {
    const { container } = render(<NetSvg net={cube} design={{}} idPrefix="t" print />);
    const cut = container.querySelector(`path[data-window="w1"]`)!;
    expect(cut).toHaveAttribute("d", windowPath(heart));
    expect(cut).toHaveAttribute("stroke", "#3A3836");
    expect(cut).not.toHaveAttribute("stroke-dasharray");
  });

  it("leave a hole in their page's art, and only in that page's", () => {
    const { container } = render(<NetSvg net={cube} design={{}} idPrefix="t" />);
    const clip = (face: string) => container.querySelector(`clipPath#t-${face} path`);
    expect(clip("c2_2")).toHaveAttribute("clip-rule", "evenodd");
    expect(clip("c2_2")!.getAttribute("d")).toContain(windowPath(heart));
    expect(clip("c2_1")!.getAttribute("d")).not.toContain(windowPath(heart));
  });
});

describe("windows on the folded shape", () => {
  it("cut a hole in their side, so what is behind shows through, and are outlined", () => {
    const { container } = render(<FoldedSvg net={cube} design={{}} idPrefix="f" />);
    const side = container.querySelector(`[data-side="c2_2"]`)!;
    expect(side.querySelector(`[data-window="w1"]`)).not.toBeNull();
    const clipped = [...side.querySelectorAll<HTMLElement>("div")].map((d) => d.getAttribute("style") ?? "").find((s) => s.includes("clip-path"));
    expect(clipped).toContain("evenodd");
    expect(container.querySelector(`[data-side="c2_1"] [data-window]`)).toBeNull();
  });
});
