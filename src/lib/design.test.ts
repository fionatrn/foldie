import { describe, expect, it } from "vitest";
import { blankDesign, labelOn, markFor, normalizeDesign, PALETTE, stickerOn, textOn } from "./design";
import { elementBox } from "./elements";
import type { Face } from "./net";
import { acrossPage, STICKERS } from "./stickers";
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

describe("stickerOn", () => {
  it("puts a sticker in the middle of a face, a third of it across", () => {
    expect(stickerOn(square, "heart", "s")).toEqual({ id: "s", kind: "sticker", sticker: "heart", x: 0, y: 0, w: 50 * 0.34, h: 50 * 0.34, rotate: 0 });
  });

  it("drops a sticker a little on an upright triangle, as text is", () => {
    expect(stickerOn(triangle, "star").y).toBeCloseTo(40 * 0.12);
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

  it("keeps how far a photo was stretched, and lets go of a stretch that makes no sense", () => {
    const opened = (photo: object) => normalizeDesign({ front: { fill: "#FFFFFF", pattern: "none", image: "data:x", photo, elements: [] } }, [square]).front.photo;
    const place = { x: 1, y: 2, scale: 0.5, rotate: 0 };
    expect(opened({ ...place, wide: 2, tall: 0.5 })).toEqual({ ...place, wide: 2, tall: 0.5 });
    expect(opened({ ...place, wide: 0 })).toBeUndefined();
    expect(opened({ ...place, tall: "2" })).toBeUndefined();
  });

  it("keeps several photos on a page, and drops one with no picture or size", () => {
    const more = { id: "p", kind: "photo", image: "data:y", x: 1, y: 2, w: 20, h: 10, rotate: 15, crop: { x: 0, y: 0, w: 0.5, h: 1 } };
    const elements = [more, { ...more, id: "q", image: undefined }, { ...more, id: "r", w: 0 }, { ...more, id: "s", crop: { x: 2 } }];
    const opened = normalizeDesign({ front: { fill: "#FFFFFF", pattern: "none", image: "data:x", elements } }, [square]).front;
    const whole: Record<string, unknown> = { ...more, id: "s" };
    delete whole.crop;
    expect(opened.elements).toEqual([more, whole]);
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

  it("keeps stickers, and drops ones it doesn't know", () => {
    const heart = stickerOn(square, "heart", "s");
    const design = normalizeDesign(
      { front: { fill: "#FFFFFF", pattern: "none", elements: [heart, { ...heart, id: "t", sticker: "unicorn" }, { ...heart, id: "u", w: 0 }] } },
      [square],
    );
    expect(design.front.elements).toEqual([heart]);
  });

  it("keeps text stickers, empty ones too, and drops ones it doesn't know", () => {
    const tag = labelOn(square, "tag", "for you", "l");
    const empty = labelOn(square, "oval", "", "m");
    const design = normalizeDesign(
      { front: { fill: "#FFFFFF", pattern: "none", elements: [tag, empty, { ...tag, id: "n", label: "star" }, { ...tag, id: "o", text: 3 }] } },
      [square],
    );
    expect(design.front.elements).toEqual([tag, empty]);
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
        for (const el of face.elements) expect(elementBox(el).w).toBeGreaterThan(0);
      }
    }
    expect(EXAMPLE_DESIGNS.cube.front.elements.map((e) => e.kind === "text" && e.text)).toEqual(["hello\nyou"]);
  });
});

describe("blankDesign", () => {
  it("leaves every face empty and the paper's own white, the Paper swatch's colour", () => {
    const faces = getTemplate("pyramid")!.faces;
    expect(faces.length).toBeGreaterThan(0);
    const design = blankDesign(faces);
    expect(Object.keys(design)).toEqual(faces.map((f) => f.id));
    for (const f of Object.values(design)) expect(f).toEqual({ fill: "#FFFFFF", pattern: "none", elements: [] });
    expect(PALETTE.find((s) => s.id === "paper")!.hex).toBe("#FFFFFF");
  });
});

describe("normalizeDesign and the old blush", () => {
  it("turns a face saved in the paler blush into today's", () => {
    const out = normalizeDesign({ lid: { fill: "#F2C4CE", pattern: "none", elements: [] } }, [{ id: "lid" }] as never);
    expect(out.lid.fill).toBe("#F4B6C4");
  });
});

describe("markFor", () => {
  it("highlights dark text in blush", () => {
    expect(markFor("#3A3836")).toBe("#F4B6C4");
    expect(markFor("#6A83A3")).toBe("#F4B6C4");
  });
  it("gives pale text a deeper pink", () => {
    for (const pale of ["#F4B6C4", "#EFD58A", "#FFFFFF", "#CFD9E4"]) expect(markFor(pale)).toBe("#C9557A");
  });
  it("gives text a shade darker than blush a paler pink", () => {
    expect(markFor("#B89AA2")).toBe("#FCE4EA");
  });
});

describe("a sticker drawn to run across a page", () => {
  it("runs from side to side as the page is turned", () => {
    const wide: Face = { id: "w", name: "W", points: [[0, 0], [90, 0], [90, 40], [0, 40]] };
    const across = STICKERS.find((s) => acrossPage(s.id))!.id;
    expect(stickerOn(wide, across).w).toBe(90);
    expect(stickerOn(wide, across, "s", 90)).toMatchObject({ w: 40, rotate: -90 });
    expect(stickerOn(wide, across, "s", 180)).toMatchObject({ w: 90, rotate: 180 });
  });
});
