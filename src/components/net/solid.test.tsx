import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { NetTemplate, Vec2 } from "@/lib/net";
import { NetSvg } from "./NetSvg";

const card: NetTemplate = {
  slug: "card",
  name: "Card",
  blurb: "",
  root: "c",
  tabs: [],
  faces: [{ id: "c", name: "Card", points: [[0, 0], [20, 0], [20, 40], [0, 40]] as Vec2[] }],
};

describe("solid sticker parts", () => {
  it("fills a sticker's solid parts in its ink, and strokes its lines", () => {
    const design = { c: { fill: "#FFFFFF", pattern: "none" as const, elements: [{ id: "s", kind: "sticker" as const, sticker: "photo-squares" as const, x: 0, y: 0, w: 14, h: 34, rotate: 0, color: "#5E8B62" }] } };
    const { container } = render(<NetSvg net={card} design={design} idPrefix="t" />);
    const filled = [...container.querySelectorAll("path")].filter((p) => p.getAttribute("fill") === "#5E8B62");
    expect(filled.length).toBeGreaterThan(0);
  });
});
