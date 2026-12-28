import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { stickerLine } from "@/lib/stickers";
import type { NetTemplate, Vec2 } from "@/lib/net";
import { FaceArt, inkLines } from "./FaceArt";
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
    const design = { c: { fill: "#FFFFFF", pattern: "none" as const, elements: [{ id: "s", kind: "sticker" as const, sticker: "sample-strip" as const, x: 0, y: 0, w: 14, h: 34, rotate: 0, color: "#5E8B62" }] } };
    const { container } = render(<NetSvg net={card} design={design} idPrefix="t" />);
    const filled = [...container.querySelectorAll("path")].filter((p) => p.getAttribute("fill") === "#5E8B62");
    expect(filled.length).toBeGreaterThan(0);
  });
});

describe("solid sticker parts in the folded view", () => {
  it("paints them with the picture, under the text put on after them, not over it with the lines", () => {
    const face = card.faces[0];
    const design = {
      fill: "#2F2E2C",
      pattern: "none" as const,
      elements: [
        { id: "p", kind: "sticker" as const, sticker: "keypad" as const, x: 0, y: 0, w: 16, h: 10, rotate: 0, color: "#B9C4D0" },
        { id: "t", kind: "text" as const, text: "HI", x: 0, y: 0, size: 4, rotate: 0, color: "#2F2E2C" },
      ],
    };
    const { container } = render(
      <svg>
        <FaceArt face={face} design={design} clipId="c" lines={false} />
      </svg>,
    );
    const panel = [...container.querySelectorAll("path")].find((p) => p.getAttribute("fill") === "#FFFFFF");
    const text = container.querySelector("text");
    expect(panel).toBeTruthy();
    expect(panel!.compareDocumentPosition(text!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // And the lines drawn on top leave it out.
    expect(inkLines(design)).toEqual([]);
  });
});

describe("paper sticker parts", () => {
  it("fills a sticker's paper parts white, under its ink: one sticker, a card with photos on it", () => {
    const design = { c: { fill: "#E3E2DF", pattern: "none" as const, elements: [{ id: "s", kind: "sticker" as const, sticker: "sample-strip" as const, x: 0, y: 0, w: 5, h: 15, rotate: 0, color: "#5E8B62" }] } };
    const { container } = render(<NetSvg net={card} design={design} idPrefix="t" />);
    const fills = [...container.querySelectorAll("[data-face] g path[fill]")].map((p) => p.getAttribute("fill"));
    expect(fills).toEqual(["#FFFFFF", "#5E8B62"]);
  });
});

describe("piped sticker lines", () => {
  const design = { fill: "#B07A4C", pattern: "none" as const, elements: [{ id: "d", kind: "sticker" as const, sticker: "sweet-door" as const, x: 0, y: 0, w: 8, h: 10, rotate: 0, color: "#F4B6C4" }] };

  it("are white on the sticker's own colour, as fine as any sticker's line", () => {
    const { container } = render(<NetSvg net={card} design={{ c: design }} idPrefix="t" />);
    const door = container.querySelector("[data-sticker=sweet-door]")!;
    expect(door.getAttribute("stroke-width")).toBe(String(stickerLine(8, 10)));
    const piped = [...door.querySelectorAll("path")].filter((p) => p.getAttribute("stroke") === "#FFFFFF");
    expect(piped.length).toBeGreaterThan(0);
    for (const p of piped) expect(p.getAttribute("stroke-width")).toBeNull();
  });

  it("stay white in the folded view", () => {
    const lines = inkLines(design);
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect([l.color, l.width]).toEqual(["#FFFFFF", stickerLine(8, 10)]);
  });
});
