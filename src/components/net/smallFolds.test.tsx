import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { finishedTemplate } from "@/lib/finish";
import { smallLine } from "@/lib/line";
import { cubeCustomNet } from "@/lib/templates";
import { NetSvg } from "./NetSvg";

const cube = finishedTemplate(cubeCustomNet(), { tabs: [], sides: {} });
const net = (line?: string) => render(<NetSvg net={cube} design={{}} idPrefix="t" line={line} />).container;
const folds = (c: HTMLElement) => [...c.querySelectorAll<SVGElement>("[data-fold]")];

describe("folds on a net drawn small, as on a template card", () => {
  it("draws them grey and finer than the cuts", () => {
    const c = net("2px");
    expect(folds(c).length).toBeGreaterThan(0);
    for (const f of folds(c)) {
      expect(f).toHaveAttribute("stroke", "#8E8A86");
      expect(f.style.strokeWidth).toBe("calc(1.1px)");
    }
    expect(c.querySelector<SVGElement>("[data-edge]:not([data-fold])")!.style.strokeWidth).toBe("2px");
  });

  it("takes the card's own line width, which grows with the card", () => {
    expect(folds(net(smallLine(150)))[0].style.strokeWidth).toContain("cqw");
  });

  it("leaves the folds of a net drawn large as they are", () => {
    for (const f of folds(net())) {
      expect(f).toHaveAttribute("stroke", "#6A83A3");
      expect(f.style.strokeWidth).toBe("");
    }
  });
});
