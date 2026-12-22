import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ICON_LINE } from "@/lib/line";
import { TECHNIQUE_ICONS, TechniqueIcon } from "./TechniqueIcon";

describe("TechniqueIcon", () => {
  it.each(TECHNIQUE_ICONS)("draws %s with the icon line at any size", (name) => {
    for (const size of [24, 56]) {
      const { container } = render(<TechniqueIcon name={name} size={size} />);
      const svg = container.querySelector("svg")!;
      expect(svg.querySelectorAll("path").length).toBeGreaterThan(0);
      // the stroke, in its 96 unit grid, shows as ICON_LINE screen px
      expect(Number(svg.getAttribute("stroke-width")) * (size / 96)).toBeCloseTo(ICON_LINE);
    }
  });

  it("fills its square when asked to, a wide box as big as a tall one, the line as fine as ever", () => {
    // How much of the square, in shares of its side, the drawing's longer way takes up.
    const share = (name: (typeof TECHNIQUE_ICONS)[number]) => {
      const { container } = render(<TechniqueIcon name={name} size={56} fit />);
      const svg = container.querySelector("svg")!;
      const side = Number(svg.getAttribute("viewBox")!.split(" ")[2]);
      expect(Number(svg.getAttribute("stroke-width")) * (56 / side)).toBeCloseTo(ICON_LINE);
      return side;
    };
    // The gable box is 72.72 wide on its grid, the tuck box 87.06 high: each with a line's width of room.
    expect(share("gableBox")).toBeCloseTo((72.72 * 56) / (56 - ICON_LINE), 0);
    expect(share("tuckFlapBox")).toBeCloseTo((87.06 * 56) / (56 - ICON_LINE), 0);
  });

  it("fills the faces with the ground it sits on, so they hide the lines behind them", () => {
    const { container } = render(<TechniqueIcon name="tuckFlap" />);
    const faces = container.querySelectorAll('path[fill="var(--icon-ground, #fff)"]');
    const lines = container.querySelectorAll("path:not([fill])");
    expect(faces.length).toBeGreaterThan(0);
    expect(lines.length).toBeGreaterThan(0);
  });
});
