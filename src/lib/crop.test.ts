import { describe, expect, it } from "vitest";
import { pullCrop, slideCrop, wholePicture } from "./crop";
import { normalizeDesign, type PhotoPlace } from "./design";
import { newPhotoPlace, photoBox, wholePhoto } from "./elements";

// On a 40 × 20 face the whole picture is 40 × 20, its middle in the middle of the page.
const face = { w: 40, h: 20 };
const whole: PhotoPlace = { x: 0, y: 0, scale: 1, rotate: 0, wide: 1, tall: 1 };

describe("cropping a photo", () => {
  it("cuts a side off where it is pulled in, the picture itself staying put", () => {
    const cut = pullCrop(whole, face, [1, 0], [20, 3], [10, 8]);
    expect(photoBox(cut, face)).toEqual({ w: 30, h: 20 });
    expect(cut).toMatchObject({ x: -5, y: 0, crop: { x: 0, y: 0, w: 0.75, h: 1 } });
    expect(wholePicture(cut, face)).toMatchObject({ x: 0, y: 0, w: 40, h: 20 });
  });

  it("cuts along the picture's own width on a page turned a quarter, where its box lies sideways", () => {
    // 20 × 10 in its own frame, its right pointing up the page.
    const laid = newPhotoPlace(face, 90, 2)!;
    expect(photoBox(laid, face)).toEqual({ w: 20, h: 10 });
    const cut = pullCrop(laid, face, [1, 0], [0, -10], [0, -5]);
    expect(photoBox(cut, face).w).toBeCloseTo(15);
    expect(photoBox(cut, face).h).toBeCloseTo(10);
    expect(cut.crop!.w).toBeCloseTo(0.75);
    expect(cut.crop!.h).toBeCloseTo(1);
    expect(cut.y).toBeCloseTo(2.5);
    const all = wholePicture(cut, face);
    expect([all.w, all.h].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([20, 10]);
  });

  it("cuts two sides at once from a corner, each as far as it is pulled", () => {
    const cut = pullCrop(whole, face, [-1, -1], [-20, -10], [-10, -5]);
    expect(cut.crop).toEqual({ x: 0.25, y: 0.25, w: 0.75, h: 0.75 });
    expect(cut).toMatchObject({ x: 5, y: 2.5 });
  });

  it("brings what was cut off back, no further than the picture reaches, and is then no crop", () => {
    const cut = pullCrop(whole, face, [1, 0], [20, 0], [10, 0]);
    const back = pullCrop(cut, face, [1, 0], [10, 0], [90, 0]);
    expect(back.crop).toBeUndefined();
    expect(photoBox(back, face)).toEqual({ w: 40, h: 20 });
  });

  it("stops before nothing is left", () => {
    expect(photoBox(pullCrop(whole, face, [1, 0], [20, 0], [-90, 0]), face).w).toBeCloseTo(3);
  });

  it("slides the frame over the picture, kept inside it", () => {
    const cut = pullCrop(whole, face, [1, 0], [20, 0], [0, 0]);
    expect(slideCrop(cut, face, [0, 0], [10, 5])).toMatchObject({ x: 0, y: 0, crop: { x: 0.25, y: 0, w: 0.5, h: 1 } });
    expect(slideCrop(cut, face, [0, 0], [90, 0]).crop!.x).toBeCloseTo(0.5);
  });

  it("follows the photo's turn: the side that lies at the bottom of the page", () => {
    // Turned a quarter clockwise, the picture's right side is at the bottom, 20 mm down.
    const cut = pullCrop({ ...whole, rotate: 90 }, face, [1, 0], [0, 20], [0, 10]);
    expect(cut.crop).toEqual({ x: 0, y: 0, w: 0.75, h: 1 });
    expect(cut.x).toBeCloseTo(0);
    expect(cut.y).toBeCloseTo(-5);
  });

  it("cuts a mirrored photo on the side it shows", () => {
    // Seen in the mirror, the right side is the picture's left.
    const cut = pullCrop({ ...whole, flipX: true }, face, [1, 0], [20, 0], [10, 0]);
    expect(cut).toMatchObject({ x: -5, crop: { x: 0.25, y: 0, w: 0.75, h: 1 } });
    expect(wholePicture(cut, face)).toMatchObject({ x: 0, y: 0, w: 40, h: 20 });
  });

  it("is not carried over to another picture put in its place", () => {
    expect(wholePhoto(pullCrop(whole, face, [1, 0], [20, 0], [10, 0]), face, 2)).not.toHaveProperty("crop");
  });

  it("is kept with a stored design, and a broken one left out", () => {
    const stored = (crop: unknown) => normalizeDesign({ a: { fill: "#FFFFFF", image: "data:,", photo: { ...whole, crop } } }, []).a.photo;
    const crop = { x: 0.25, y: 0, w: 0.75, h: 1 };
    expect(stored(crop)).toEqual({ ...whole, crop });
    for (const broken of [null, { x: 0, y: 0, w: 0, h: 1 }, { x: 0.5, y: 0, w: 0.75, h: 1 }, { x: "0", y: 0, w: 1, h: 1 }]) expect(stored(broken)).toEqual(whole);
  });
});
