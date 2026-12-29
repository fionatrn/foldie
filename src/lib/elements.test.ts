import { describe, expect, it } from "vitest";
import { normalizeDesign, PHOTO_COVER, PHOTO_ID, type FaceDesign, type LabelElement, type PhotoPlace, type ShapeElement, type StickerElement, type TextElement } from "./design";
import { coverPhoto, elementAt, elementBox, labelText, newPhotoPlace, pickAt, pasteElement, coveringPhoto, photoBox, photoOnto, restack, restackPage, withoutPhoto, wrapWords, resizeElement, resizePhoto, rotateText, stretchElement, stretchPhoto, textBox, uncutPhoto, wholePhoto } from "./elements";
import type { Face } from "./net";

const hello: TextElement = { id: "a", kind: "text", text: "hello", x: 10, y: 5, size: 8, rotate: 0 };
const heart: StickerElement = { id: "h", kind: "sticker", sticker: "heart", x: 0, y: 0, w: 12, h: 12, rotate: 0 };

describe("resizeElement", () => {
  it("grows the font with the box from the corner pulled, the opposite corner staying put", () => {
    const { w, h } = textBox(hello);
    // Pulled from its bottom-right corner to twice as far from its top-left one.
    const big = resizeElement(hello, [1, 1], [10 + w / 2, 5 + h / 2], [10 + w * 1.5, 5 + h * 1.5]);
    expect(big.size).toBeCloseTo(16);
    expect(big.x - textBox(big).w / 2).toBeCloseTo(10 - w / 2);
    expect(big.y - textBox(big).h / 2).toBeCloseTo(5 - h / 2);
  });

  it("shrinks the text to 1.4 mm (4 pt, small print) and no further, even when the corner is dragged onto the opposite one", () => {
    const { w, h } = textBox(hello);
    expect(resizeElement(hello, [-1, -1], [10 - w / 2, 5 - h / 2], [10 + w / 2, 5 + h / 2]).size).toBe(1.4);
  });
});

describe("stickers", () => {
  it("sit in their own box", () => {
    expect(elementBox(heart)).toEqual({ w: 12, h: 12 });
    expect(elementBox(hello)).toEqual(textBox(hello));
  });

  it("grow from any corner pulled out, keeping their shape, the opposite corner staying put", () => {
    const wide = { ...heart, w: 24 };
    expect(resizeElement(wide, [1, 1], [12, 6], [36, 18])).toMatchObject({ w: 48, h: 24, x: 12, y: 6 });
    expect(resizeElement(wide, [-1, -1], [-12, -6], [-36, -18])).toMatchObject({ w: 48, h: 24, x: -12, y: -6 });
    expect(resizeElement(wide, [1, -1], [12, -6], [36, -18])).toMatchObject({ w: 48, h: 24, x: 12, y: -6 });
  });

  it("never shrink below 3 mm, still held at the opposite corner", () => {
    const wide = { ...heart, w: 24 };
    expect(resizeElement(wide, [1, 1], [12, 6], [-12, -6])).toMatchObject({ w: 6, h: 3, x: -9, y: -4.5 });
  });

  it("grow from a corner along their own turn", () => {
    // Turned a quarter: its bottom-right corner sits at the lower left on the page.
    const r = resizeElement({ ...heart, rotate: 90 }, [1, 1], [-6, 6], [-18, 18]);
    expect(r.w).toBeCloseTo(24);
    expect(r.x).toBeCloseTo(-6);
    expect(r.y).toBeCloseTo(6);
  });

  it("stretch wider or taller alone from any side, the opposite side staying put", () => {
    expect(stretchElement(heart, [1, 0], [15, 4])).toMatchObject({ w: 21, h: 12, x: 4.5, y: 0 });
    expect(stretchElement(heart, [-1, 0], [-15, 4])).toMatchObject({ w: 21, h: 12, x: -4.5, y: 0 });
    expect(stretchElement(heart, [0, 1], [3, 10])).toMatchObject({ w: 12, h: 16, x: 0, y: 2 });
    expect(stretchElement(heart, [0, -1], [3, -10])).toMatchObject({ w: 12, h: 16, x: 0, y: -2 });
    expect(stretchElement(heart, [1, 0], [-10, 0])).toMatchObject({ w: 3, x: -4.5 });
  });

  it("stretch along their own turn", () => {
    // Turned a quarter: its width now runs down the page.
    const r = stretchElement({ ...heart, rotate: 90 }, [1, 0], [0, 15]);
    expect(r.w).toBeCloseTo(21);
    expect(r.x).toBeCloseTo(0);
    expect(r.y).toBeCloseTo(4.5);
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
    expect(stretchElement(tag, [1, 0], [30, 0]).w).toBe(50);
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

  it("snaps to the steps of 45° between, too", () => {
    // 42° right of straight up
    const a = (42 * Math.PI) / 180;
    expect(rotateText(hello, [10 + Math.sin(a) * 20, 5 - Math.cos(a) * 20]).rotate).toBe(45);
  });

  it("snaps nowhere when free", () => {
    const at = (deg: number): [number, number] => [10 + Math.sin((deg * Math.PI) / 180) * 20, 5 - Math.cos((deg * Math.PI) / 180) * 20];
    expect(rotateText(hello, at(3), true).rotate).toBe(3);
    expect(rotateText(hello, at(42), true).rotate).toBe(42);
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

  // The words' true widths at size 10, measured from the font files.
  it.each([
    ["modern", 78.8],
    ["serif", 70.3],
    ["mono", 85.7],
    ["elegant", 61.1],
    ["ballet", 63.7],
  ] as const)("fits the words set in %s, without much room left over", (font, width) => {
    const box = textBox({ ...hello, text: "Happy Birthday", size: 10, font });
    expect(box.w).toBeGreaterThanOrEqual(width);
    expect(box.w).toBeLessThan(width * 1.1);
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

describe("resizePhoto", () => {
  it("scales from the corner pulled, the opposite corner staying put", () => {
    const place: PhotoPlace = { x: 0, y: 0, scale: 1, rotate: 0 };
    // A 40 × 20 face: the photo's top-left corner pulled out to twice as far from its bottom-right one.
    expect(resizePhoto(place, { w: 40, h: 20 }, [-1, -1], [-20, -10], [-60, -30])).toMatchObject({ scale: 2, x: -20, y: -10 });
  });

  it("keeps a stretched photo's proportions, down to its smallest", () => {
    // Twice as wide as the 40 × 20 face, half as tall: 80 × 10.
    const place: PhotoPlace = { x: 0, y: 0, scale: 1, rotate: 0, wide: 2, tall: 0.5 };
    expect(photoBox(resizePhoto(place, { w: 40, h: 20 }, [1, 1], [40, 5], [0, 0]), { w: 40, h: 20 })).toEqual({ w: 40, h: 5 });
    const smallest = photoBox(resizePhoto(place, { w: 40, h: 20 }, [1, 1], [40, 5], [-40, -5]), { w: 40, h: 20 });
    expect(smallest.w).toBeCloseTo(16);
    expect(smallest.h).toBeCloseTo(2);
  });
});

describe("a photo's whole picture", () => {
  const face = { w: 40, h: 20 };

  it("fits inside the page when it is put there, wide or tall", () => {
    expect(photoBox(wholePhoto(PHOTO_COVER, face, 4), face)).toEqual({ w: 40, h: 10 });
    expect(photoBox(wholePhoto(PHOTO_COVER, face, 0.5), face)).toEqual({ w: 10, h: 20 });
  });

  it("fits where the photo it takes the place of was moved to, however often it is swapped", () => {
    const place: PhotoPlace = { x: 5, y: 2, scale: 0.5, rotate: 30 };
    const next = wholePhoto(wholePhoto(place, face, 0.5), face, 4);
    expect(next).toMatchObject({ x: 5, y: 2, rotate: 30 });
    expect(photoBox(next, face)).toEqual({ w: 20, h: 5 });
  });

  it("reaches past the page where it covers it, so making it smaller brings the rest in", () => {
    expect(photoBox(coveringPhoto(face, 4), face)).toEqual({ w: 80, h: 20 });
    expect(photoBox(coveringPhoto(face, 1), face)).toEqual({ w: 40, h: 40 });
    expect(photoBox(coveringPhoto(face, undefined), face)).toEqual(face);
  });

  it("comes back about the same middle for a photo cut to its page's shape before", () => {
    const cut: PhotoPlace = { x: 5, y: 2, scale: 0.5, rotate: 30 };
    const whole = uncutPhoto(cut, face, 4);
    expect(whole).toMatchObject({ x: 5, y: 2, rotate: 30 });
    expect(photoBox(whole, face)).toEqual({ w: 40, h: 10 });
    // One pulled out of shape by hand stays so.
    expect(uncutPhoto({ ...cut, wide: 3 }, face, 4)).toEqual({ ...cut, wide: 3 });
  });

  it("keeps its size on another page", () => {
    const place: PhotoPlace = { x: 5, y: 2, scale: 0.5, rotate: 0, wide: 0.5 };
    expect(photoBox(photoOnto(place, face, { w: 50, h: 50 }), { w: 50, h: 50 })).toEqual({ w: 10, h: 10 });
    expect(photoOnto(place, face, face)).toEqual(place);
  });
});

describe("stretchPhoto", () => {
  const face = { w: 40, h: 20 };
  const cover: PhotoPlace = { x: 0, y: 0, scale: 1, rotate: 0 };

  it("makes a photo wider or taller alone, the opposite side staying put", () => {
    const wide = stretchPhoto(cover, face, [1, 0], [40, 7]);
    expect(photoBox(wide, face)).toEqual({ w: 60, h: 20 });
    expect(wide).toMatchObject({ x: 10, y: 0 });
    const tall = stretchPhoto(wide, face, [0, -1], [3, -30]);
    expect(photoBox(tall, face)).toEqual({ w: 60, h: 40 });
    expect(tall).toMatchObject({ x: 10, y: -10 });
  });

  it("stretches one laid sideways along its own box, and a new photo in its place keeps the stretch", () => {
    const laid = coverPhoto(face, 90)!;
    expect(photoBox(laid, face)).toEqual({ w: 20, h: 40 });
    const wide: PhotoPlace = { ...laid, wide: 2 };
    expect(photoBox(wide, face)).toEqual({ w: 40, h: 40 });
    expect(coverPhoto(face, 0, wide)).toBe(wide);
  });

  it("stops at the smallest a sticker can be", () => {
    expect(photoBox(stretchPhoto(cover, face, [1, 0], [-90, 0]), face).w).toBeCloseTo(3);
  });
});

describe("moving an element a layer forward or back", () => {
  const box = (id: string, x: number, y = 0): ShapeElement => ({ id, kind: "shape", shape: "square", x, y, w: 10, h: 10, rotate: 0, filled: true });
  const ids = (els: { id: string }[]) => els.map((e) => e.id).join(" ");

  it("swaps with its neighbour when they overlap", () => {
    expect(ids(restack([box("a", 0), box("b", 2)], "b", -1))).toBe("b a");
    expect(ids(restack([box("a", 0), box("b", 2)], "a", 1))).toBe("b a");
  });

  it("goes past the elements it does not touch, to behind the next one it lies on", () => {
    // A text written over the heart, with the page's other bits added after the heart, elsewhere.
    const page = [box("heart", 0), box("far1", 50), box("far2", 0, 50), box("text", 3)];
    expect(ids(restack(page, "text", -1))).toBe("text heart far1 far2");
  });

  it("comes forward past what it does not touch, to over the next one it lies under", () => {
    const page = [box("text", 3), box("far1", 50), box("heart", 0), box("far2", 0, 50)];
    expect(ids(restack(page, "text", 1))).toBe("far1 heart text far2");
  });

  it("goes all the way back, or forward, when nothing that way touches it", () => {
    expect(ids(restack([box("a", 0), box("far", 50), box("b", 3), box("c", 99)], "c", -1))).toBe("c a far b");
    expect(ids(restack([box("a", 0), box("far", 50)], "a", 1))).toBe("far a");
  });

  it("stays put at the bottom or top", () => {
    const page = [box("a", 0), box("b", 2)];
    expect(restack(page, "a", -1)).toBe(page);
    expect(restack(page, "b", 1)).toBe(page);
  });

  it("counts a turned element by the corners it reaches", () => {
    // A long bar turned upright reaches down to the box below it; lying flat it would not.
    const bar: ShapeElement = { ...box("bar", 0, 0), w: 40, h: 2, rotate: 90 };
    expect(ids(restack([box("low", 0, 15), box("far", 60), bar], "bar", -1))).toBe("bar low far");
  });
});

describe("the page's photo among the layers", () => {
  const size = { w: 40, h: 40 };
  const box = (id: string, x: number, more: Partial<ShapeElement> = {}): ShapeElement => ({ id, kind: "shape", shape: "square", x, y: 0, w: 8, h: 8, rotate: 0, filled: true, ...more });
  // A photo 20 mm across in the middle of the page.
  const page = (...elements: ShapeElement[]): FaceDesign => ({ fill: "#FFFFFF", pattern: "none", image: "data:x", photo: { x: 0, y: 0, scale: 0.5, rotate: 0 }, elements });
  /** What a click on the middle picks, once what it hits is taken away again and again: the layers there, top down. */
  const topDown = (p: FaceDesign) => {
    const seen: string[] = [];
    for (let id = pickAt(p, size, [0, 0]); id; id = pickAt(p, size, [0, 0])) {
      seen.push(id);
      p = id === PHOTO_ID ? { ...p, image: undefined } : { ...p, elements: p.elements.filter((e) => e.id !== id) };
    }
    return seen.join(" ");
  };

  it("lies under everything until it is moved, as in designs from before", () => {
    expect(topDown(page(box("a", 0), box("b", 0)))).toBe("b a photo");
  });

  it("comes forward one layer at a time, up to the top, and goes back again", () => {
    let p = page(box("a", 0), box("b", 0));
    p = restackPage(p, size, PHOTO_ID, 1);
    expect(topDown(p)).toBe("b photo a");
    p = restackPage(p, size, PHOTO_ID, 1);
    expect(topDown(p)).toBe("photo b a");
    expect(restackPage(p, size, PHOTO_ID, 1)).toBe(p);
    p = restackPage(p, size, PHOTO_ID, -1);
    expect(topDown(p)).toBe("b photo a");
    p = restackPage(p, size, PHOTO_ID, -1);
    expect(topDown(p)).toBe("b a photo");
    expect(restackPage(p, size, PHOTO_ID, -1)).toBe(p);
  });

  it("is passed by the things on the page as they are moved", () => {
    let p = page(box("a", 0));
    p = restackPage(p, size, "a", -1);
    expect(topDown(p)).toBe("photo a");
    p = restackPage(p, size, "a", 1);
    expect(topDown(p)).toBe("a photo");
  });

  it("goes past what it does not touch, to over the next one it lies under", () => {
    const p = restackPage(page(box("far", 18), box("a", 0), box("b", 0)), size, PHOTO_ID, 1);
    expect(topDown(p)).toBe("b photo a");
  });

  it("keeps its layer once the design is saved and opened again", () => {
    const p = restackPage(page(box("a", 0), box("b", 0)), size, PHOTO_ID, 1);
    const face: Face = { id: "f", label: "", points: [[0, 0], [40, 0], [40, 40], [0, 40]] } as unknown as Face;
    expect(topDown(normalizeDesign(JSON.parse(JSON.stringify({ f: p })), [face]).f)).toBe("b photo a");
  });

  it("taken off, leaves nothing behind: the next photo lies under everything again", () => {
    const off = withoutPhoto(restackPage(page(box("a", 0), box("b", 0)), size, PHOTO_ID, 1));
    expect(off.image).toBeUndefined();
    expect(topDown({ ...off, image: "data:y" })).toBe("b a photo");
  });

  it("does not take a copy of something under it along under it", () => {
    const p = restackPage(page(box("a", 0)), size, "a", -1);
    const face: Face = { id: "f", label: "", points: [[0, 0], [40, 0], [40, 40], [0, 40]] } as unknown as Face;
    const copy = pasteElement(p.elements[0], face, [], "copy");
    expect(topDown({ ...p, elements: [...p.elements, copy] })).toBe("copy photo a");
  });
});

describe("moving a layer past a see-through outline", () => {
  it("still stops at a shape whose box only just meets it, as their lines may touch", () => {
    const ring: ShapeElement = { id: "ring", kind: "shape", shape: "circle", x: 0, y: 0, w: 10, h: 10, rotate: 0, line: 1.2 };
    const next: ShapeElement = { ...ring, id: "next", x: 10.5 };
    const far: ShapeElement = { ...ring, id: "far", x: 50 };
    const under: ShapeElement = { ...ring, id: "under", x: 12 };
    expect(restack([under, ring, far, next], "next", -1).map((e) => e.id).join(" ")).toBe("under next ring far");
  });
});

describe("a photo put on a turned page", () => {
  const face = { w: 90, h: 40 };
  it("reads the right way up and covers the page exactly, whole quarters turned", () => {
    expect(coverPhoto(face, 0)).toBeUndefined();
    const side = coverPhoto(face, 90)!;
    expect(side).toMatchObject({ x: 0, y: 0, rotate: -90 });
    // Turned with the page, its own width runs along the page's height.
    expect(photoBox(side, face)).toEqual({ w: 40, h: 90 });
    expect(photoBox(coverPhoto(face, 180)!, face)).toEqual({ w: 90, h: 40 });
  });

  it("still covers every corner of the page, turned freely", () => {
    for (const turn of [30, -50, 100]) {
      const { w, h } = photoBox(coverPhoto(face, turn)!, face);
      const t = (turn * Math.PI) / 180;
      for (const [x, y] of [[45, 20], [-45, 20]]) {
        expect(Math.abs(x * Math.cos(t) - y * Math.sin(t))).toBeLessThanOrEqual(w / 2 + 1e-6);
        expect(Math.abs(x * Math.sin(t) + y * Math.cos(t))).toBeLessThanOrEqual(h / 2 + 1e-6);
      }
    }
  });

  it("is there whole and the right way up once its shape is known", () => {
    // Twice as wide as tall, on a 90 × 40 page.
    expect(photoBox(newPhotoPlace(face, 0, 2)!, face)).toEqual({ w: 80, h: 40 });
    const side = newPhotoPlace(face, 90, 2)!;
    expect(side).toMatchObject({ x: 0, y: 0, rotate: -90 });
    expect(photoBox(side, face)).toEqual({ w: 40, h: 20 });
    // Turned freely, its corners still lie on the page.
    const { w, h } = photoBox(newPhotoPlace(face, 30, 2)!, face);
    const [c, s] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    expect(w * c + h * s).toBeLessThanOrEqual(90 + 1e-6);
    expect(w * s + h * c).toBeCloseTo(40);
  });

  it("is cut to its box, not squashed into the one before's, until its shape is known", () => {
    const stretched: PhotoPlace = { x: 4, y: 0, scale: 0.5, rotate: 0, wide: 3, tall: 1 };
    expect(newPhotoPlace(face, 0, undefined, { place: stretched })).toEqual({ x: 4, y: 0, scale: 0.5, rotate: 0 });
  });

  it("does not take over what was cropped off the one before", () => {
    const crop = { x: 0.25, y: 0, w: 0.5, h: 1 };
    const cropped: PhotoPlace = { x: 0, y: 0, scale: 1, rotate: 0, wide: 1, tall: 1, crop };
    expect(newPhotoPlace(face, 0, 2, { place: cropped, shape: 4.5 })).not.toHaveProperty("crop");
    expect(newPhotoPlace(face, 0, undefined, { place: cropped })).not.toHaveProperty("crop");
  });

  it("turns with the page where the one before was only put there whole, and stays where that was moved to by hand", () => {
    const put = { place: newPhotoPlace(face, 90, 2)!, shape: 2 };
    expect(newPhotoPlace(face, 0, 0.5, put)).toEqual(newPhotoPlace(face, 0, 0.5));
    const moved = { ...put, place: { ...put.place, x: 4 } };
    const next = newPhotoPlace(face, 0, 0.5, moved)!;
    expect(next).toMatchObject({ x: 4, rotate: -90, sideways: true });
    expect(photoBox(next, face)).toEqual({ w: 40, h: 80 });
  });

  it("stays where it was put by hand when another photo takes its place, but not where it only covered", () => {
    const byHand: PhotoPlace = { x: 4, y: 0, scale: 0.5, rotate: 10 };
    expect(coverPhoto(face, 90, byHand)).toBe(byHand);
    expect(coverPhoto(face, 90, coverPhoto(face, 180))).toEqual(coverPhoto(face, 90));
    expect(coverPhoto(face, 0, coverPhoto(face, 90))).toBeUndefined();
  });
});
