import { describe, expect, it } from "vitest";
import { PHOTO_ID, type LabelElement, type StickerElement, type TextElement } from "./design";
import { elementAt, elementBox, labelText, pickAt, pasteElement, wrapWords, resizeElement, rotateText, stretchElement, textBox } from "./elements";
import type { Face } from "./net";

const hello: TextElement = { id: "a", kind: "text", text: "hello", x: 10, y: 5, size: 8, rotate: 0 };
const heart: StickerElement = { id: "h", kind: "sticker", sticker: "heart", x: 0, y: 0, w: 12, h: 12, rotate: 0 };

describe("resizeElement", () => {
  it("grows the font with the box: pulling a corner twice as far from the middle doubles the size", () => {
    expect(resizeElement(hello, [20, 15], [30, 25]).size).toBe(16);
  });

  it("never shrinks the text below 2 mm, even when the corner is dragged onto the middle", () => {
    expect(resizeElement(hello, [20, 15], [10, 5]).size).toBe(2);
  });
});

describe("stickers", () => {
  it("sit in their own box", () => {
    expect(elementBox(heart)).toEqual({ w: 12, h: 12 });
    expect(elementBox(hello)).toEqual(textBox(hello));
  });

  it("grow with the corner pulled out, keeping their shape, and never shrink below 3 mm", () => {
    const wide = { ...heart, w: 24 };
    expect(resizeElement(wide, [12, 6], [24, 12])).toMatchObject({ w: 48, h: 24 });
    expect(resizeElement(wide, [12, 6], [0, 0])).toMatchObject({ w: 6, h: 3 });
  });

  it("stretch wider or taller alone from a side, about their middle", () => {
    expect(stretchElement(heart, "w", [15, 4])).toMatchObject({ w: 30, h: 12 });
    expect(stretchElement(heart, "h", [3, -10])).toMatchObject({ w: 12, h: 20 });
    expect(stretchElement(heart, "w", [0.5, 0]).w).toBe(3);
  });

  it("stretch along their own turn", () => {
    // Turned a quarter: its width now runs down the page.
    expect(stretchElement({ ...heart, rotate: 90 }, "w", [0, 15]).w).toBeCloseTo(30);
    expect(stretchElement({ ...heart, rotate: 90 }, "h", [15, 0]).h).toBeCloseTo(30);
  });

  it("paste beside themselves, a little down and right", () => {
    const square: Face = { id: "sq", name: "", points: [[0, 0], [60, 0], [60, 60], [0, 60]] };
    const copy = pasteElement(heart, square, [heart], "c");
    expect(copy).toMatchObject({ id: "c", kind: "sticker", sticker: "heart" });
    expect(copy.x).toBeGreaterThan(0);
    expect(copy.y).toBeGreaterThan(0);
  });
});

describe("text stickers", () => {
  const tag: LabelElement = { id: "l", kind: "label", label: "ticket", text: "hi", x: 0, y: 0, w: 40, h: 18, rotate: 0 };

  it("set their words smaller the more there are", () => {
    const short = labelText(tag).size;
    const long = labelText({ ...tag, text: "a much longer line of words" }).size;
    expect(long).toBeLessThan(short);
  });

  it("break long words into the lines that let them be largest, and keep the user's own breaks", () => {
    const words = "happy birthday my dearest friend";
    const fitted = labelText({ ...tag, w: 30, h: 24, text: words });
    expect(fitted.text.split("\n").length).toBeGreaterThan(1);
    expect(fitted.text.replace(/\n/g, " ")).toBe(words);
    expect(labelText({ ...tag, text: "one\ntwo three" }).text).toBe("one\ntwo three");
  });

  it("keep their words inside the label, centred and turned with it", () => {
    const fitted = labelText({ ...tag, text: "a much longer line of words" });
    expect(textBox(fitted).w).toBeLessThanOrEqual(40);
    expect(textBox(fitted).h).toBeLessThanOrEqual(18);
    expect(fitted).toMatchObject({ x: 0, y: 0, rotate: 0 });
    expect(fitted.align).toBeUndefined();
    expect(labelText({ ...tag, rotate: 30 }).rotate).toBe(30);
  });

  it("can be left empty", () => {
    expect(labelText({ ...tag, text: "" }).text).toBe("");
  });

  it("stretch from a side like stickers", () => {
    expect(stretchElement(tag, "w", [30, 0]).w).toBe(60);
    expect(elementBox(tag)).toEqual({ w: 40, h: 18 });
  });
});

describe("wrapWords", () => {
  it("breaks at spaces into lines of about even length", () => {
    expect(wrapWords("happy birthday my dear", 2)).toBe("happy birthday\nmy dear");
    expect(wrapWords("one", 3)).toBe("one");
  });
});

describe("rotateText", () => {
  // The turn handle sits straight above the text, so pointing up means no turn.
  it("follows the pointer around the middle of the text", () => {
    expect(rotateText(hello, [10, -20]).rotate).toBe(0);
    expect(rotateText(hello, [30, 5]).rotate).toBe(90);
    expect(rotateText(hello, [-10, 5]).rotate).toBe(-90);
    expect(rotateText(hello, [20, -5]).rotate).toBe(45);
  });

  it("snaps to straight when the pointer is within a few degrees of it", () => {
    // 3° right of straight up
    expect(rotateText(hello, [10 + Math.sin(Math.PI / 60) * 20, 5 - Math.cos(Math.PI / 60) * 20]).rotate).toBe(0);
  });

  it("turns in whole degrees", () => {
    // 30.4° right of straight up
    const a = (30.4 * Math.PI) / 180;
    expect(rotateText(hello, [10 + Math.sin(a) * 20, 5 - Math.cos(a) * 20]).rotate).toBe(30);
  });
});

describe("textBox", () => {
  it("is as tall as one line and wider for longer words", () => {
    const short = textBox({ ...hello, text: "hi" });
    const long = textBox({ ...hello, text: "hello there" });
    expect(short.h).toBeCloseTo(8 * 1.2);
    expect(long.w).toBeGreaterThan(short.w);
  });

  it("measures the longest line and stacks the lines", () => {
    const one = textBox({ ...hello, text: "hello" });
    const two = textBox({ ...hello, text: "hi\nhello" });
    expect(two.w).toBeCloseTo(one.w);
    expect(two.h).toBeCloseTo(8 * 1.2 * 2);
  });

  it("grows with the font", () => {
    const big = textBox({ ...hello, size: 16 });
    const small = textBox(hello);
    expect(big.w).toBeCloseTo(small.w * 2);
    expect(big.h).toBeCloseTo(small.h * 2);
  });

  it("keeps a typing space when the text is empty", () => {
    expect(textBox({ ...hello, text: "" }).w).toBeGreaterThan(0);
  });
});

describe("pasteElement", () => {
  const square: Face = { id: "sq", name: "", points: [[0, 0], [60, 0], [60, 60], [0, 60]] };

  it("keeps the copy where the original was on a page with nothing there", () => {
    expect(pasteElement(hello, square, [], "b")).toEqual({ ...hello, id: "b" });
  });

  it("nudges the copy down and right past texts on the same spot", () => {
    const once = pasteElement(hello, square, [hello], "b");
    expect(once.x).toBeCloseTo(16.4);
    expect(once.y).toBeCloseTo(11.4);
    const twice = pasteElement(hello, square, [hello, once], "c");
    expect(twice.x).toBeCloseTo(22.8);
    expect(twice.y).toBeCloseTo(17.8);
  });

  it("keeps the copy inside a smaller page", () => {
    const far = { ...hello, x: 90, y: -90 };
    const p = pasteElement(far, square, [], "b");
    expect([p.x, p.y]).toEqual([30, -30]);
  });
});

describe("textBox", () => {
  it("is wider in a wide font", () => {
    expect(textBox({ ...hello, font: "typewriter" }).w).toBeGreaterThan(textBox(hello).w);
  });
});

describe("elementAt", () => {
  it("finds the element under a point, inside its turned box", () => {
    expect(elementAt([hello, heart], [10, 5])?.id).toBe("a");
    expect(elementAt([hello, heart], [5.9, 0])?.id).toBe("h");
    expect(elementAt([{ ...heart, w: 4, h: 20, rotate: 90 }], [9, 0])?.id).toBe("h");
    expect(elementAt([{ ...heart, w: 4, h: 20, rotate: 90 }], [0, 9])).toBeNull();
  });

  it("picks the one drawn on top, and passes over empty text", () => {
    const below = { ...heart, id: "below" };
    expect(elementAt([below, heart], [0, 0])?.id).toBe("h");
    expect(elementAt([heart, { ...hello, x: 0, y: 0, text: "" }], [0, 0])?.id).toBe("h");
  });
});

describe("pickAt", () => {
  const sticker: StickerElement = { id: "s", kind: "sticker", sticker: "star", x: -6, y: 0, w: 4, h: 4, rotate: 0 };
  const page = { fill: "#FFFFFF", pattern: "none" as const, elements: [sticker], image: "data:image/png;base64,", photo: { x: 4, y: 0, scale: 0.5, rotate: 0 } };
  const size = { w: 20, h: 20 };

  it("picks the element under a point, over the photo", () => {
    expect(pickAt(page, size, [-6, 1])).toBe("s");
  });

  it("picks the page's photo where it shows and nothing is over it", () => {
    expect(pickAt(page, size, [4, 4])).toBe(PHOTO_ID);
    expect(pickAt(page, size, [4, 6])).toBeNull();
    expect(pickAt({ ...page, image: undefined }, size, [4, 4])).toBeNull();
  });
});
