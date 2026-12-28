import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BLANK_FACE } from "@/lib/design";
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

describe("the seam where two pages meet, seen through the gaps of a fold", () => {
  const green = Object.fromEntries(cube.faces.map((f) => [f.id, { ...BLANK_FACE, fill: "#BFD1B3" }]));

  it("has the page's colour under it, so the ground doesn't shine through", () => {
    const c = render(<NetSvg net={cube} design={green} idPrefix="t" line="2px" />).container;
    const place = (l: Element) => ["x1", "y1", "x2", "y2"].map((k) => l.getAttribute(k)).join(" ");
    const seams = [...c.querySelectorAll("[data-seam]")];
    expect(seams.map(place).sort()).toEqual(folds(c).map(place).sort());
    for (const s of seams) {
      expect(s).toHaveAttribute("stroke", "#BFD1B3");
      expect(s.compareDocumentPosition(c.querySelector("[data-face]")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("stays off the print sheet", () => {
    expect(render(<NetSvg net={cube} design={green} idPrefix="t" print />).container.querySelector("[data-seam]")).toBeNull();
  });
});
