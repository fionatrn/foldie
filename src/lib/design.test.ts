import { describe, expect, it } from "vitest";
import { normalizeDesign, textOn } from "./design";
import type { Face } from "./net";
import { EXAMPLE_DESIGNS, getTemplate } from "./templates";

const square: Face = { id: "front", name: "Front", points: [[0, 0], [50, 0], [50, 50], [0, 50]] };
const sideways: Face = { id: "side", name: "Side", points: [[0, 0], [30, 0], [30, 60], [0, 60]], upright: 90 };
const triangle: Face = { id: "roof", name: "Roof", points: [[0, 40], [20, 0], [40, 40]] };

describe("textOn", () => {
  it("centres text on a face and sizes it to the face", () => {
    expect(textOn(square, "hi", "t")).toEqual({ id: "t", kind: "text", text: "hi", x: 0, y: 0, size: 50 * 0.17, rotate: 0 });
  });

  it("measures a turned face in its upright frame", () => {
    expect(textOn(sideways, "hi").size).toBeCloseTo(30 * 0.17);
  });

  it("drops text a little on an upright triangle, where there is more room", () => {
    const t = textOn(triangle, "hi");
    expect(t.y).toBeCloseTo(40 * 0.12);
    expect(t.size).toBeCloseTo(40 * 0.13);
  });
});

describe("normalizeDesign", () => {
  it("turns an old single text into one text element", () => {
    const design = normalizeDesign({ front: { fill: "#CFD9E4", pattern: "dots", text: "hello\nyou" } }, [square]);
    expect(design.front).toEqual({
      fill: "#CFD9E4",
      pattern: "dots",
      elements: [textOn(square, "hello\nyou", "front-text")],
    });
  });

  it("keeps the photo and drops empty text", () => {
    const design = normalizeDesign({ front: { fill: "#FFFFFF", pattern: "none", image: "data:x", text: "  " } }, [square]);
    expect(design.front).toEqual({ fill: "#FFFFFF", pattern: "none", image: "data:x", elements: [] });
  });

  it("keeps current designs as they are", () => {
    const current = { front: { fill: "#FFFFFF", pattern: "stars", elements: [textOn(square, "yo", "a")] } };
    expect(normalizeDesign(current, [square])).toEqual(current);
  });

  it("drops broken elements and falls back for unknown fills and patterns", () => {
    const design = normalizeDesign(
      { front: { fill: 3, pattern: "zigzag", elements: [{ kind: "text", id: "a", text: "x", x: "1" }, null] } },
      [square],
    );
    expect(design.front).toEqual({ fill: "#FFFFFF", pattern: "none", elements: [] });
  });

  it("ignores anything that isn't a design", () => {
    expect(normalizeDesign(null, [square])).toEqual({});
    expect(normalizeDesign("nope", [square])).toEqual({});
  });
});

describe("example designs", () => {
  it("place each example text on a face the template has", () => {
    for (const [slug, design] of Object.entries(EXAMPLE_DESIGNS)) {
      const faces = new Set(getTemplate(slug)!.faces.map((f) => f.id));
      for (const [id, face] of Object.entries(design)) {
        expect(faces.has(id)).toBe(true);
        for (const el of face.elements) expect(el.size).toBeGreaterThan(0);
      }
    }
    expect(EXAMPLE_DESIGNS.cube.front.elements.map((e) => e.text)).toEqual(["hello\nyou"]);
  });
});
