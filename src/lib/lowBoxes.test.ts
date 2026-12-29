import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isFlap, withFlaps } from "./flaps";
import { apply, foldTransforms, netBounds, type Vec3 } from "./net";
import mailerBoxDesign from "./examples/mailer-box.json";
import { EXAMPLE_DESIGNS, getTemplate, TEMPLATES } from "./templates";

/** Every page of `slug` folded up, flaps included: its corners in space, x to the right, y towards you, up over the table. */
function folded(slug: string) {
  const net = withFlaps(getTemplate(slug)!);
  const t = foldTransforms(net, 1);
  return new Map(net.faces.map((f) => [f.id, f.points.map(([x, y]) => apply(t.get(f.id)!, [x, y, 0]))]));
}

const range = (pts: Vec3[]) => [0, 1, 2].map((i) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))]);
const sizeOf = (slug: string) => range([...folded(slug)].filter(([id]) => !isFlap(id)).flatMap(([, p]) => p)).map(([lo, hi]) => Math.round((hi - lo) * 100) / 100);

/** The template's flaps by page: "glue" where it is a plain tab. */
const flaps = (slug: string) => getTemplate(slug)!.tabs.map((t) => `${t.face} ${t.part ?? t.kind ?? "glue"}`).sort();

/** Every flap in the box the pages make, but for `through` mm under its base. */
const inside = (slug: string, through = 0) => {
  const pages = folded(slug);
  const box = range([...pages].filter(([id]) => !isFlap(id)).flatMap(([, p]) => p));
  for (const [id, pts] of pages)
    if (isFlap(id))
      for (const p of pts)
        for (const i of [0, 1, 2]) {
          expect(p[i], id).toBeGreaterThan(box[i][0] - 0.5);
          expect(p[i], id).toBeLessThan(box[i][1] + 0.5 + (i === 2 ? through : 0));
        }
};

const fitsA4 = (slug: string) => {
  const b = netBounds(getTemplate(slug)!);
  return Math.max(b.w, b.h) < 277 && Math.min(b.w, b.h) < 190;
};

describe("the mailer box", () => {
  it("is a low box, half as big as the wide one Fiona built", () => {
    expect(sizeOf("mailer-box")).toEqual([75, 60, 20]);
  });

  it("hangs its walls on the base, and closes with a tuck flap from the back over a thumb notch in the front", () => {
    expect(getTemplate("mailer-box")!.root).toBe("base");
    expect(flaps("mailer-box")).toEqual(["back dust", "back dust", "front dust", "front dust", "left wall", "lid tuck", "right wall"]);
    expect(getTemplate("mailer-box")!.profiles).toEqual([{ face: "front", edge: 0, profile: "thumb" }]);
  });

  it("has double side walls whose tabs go through slots in the base, so nothing is glued", () => {
    const { tabs, locks } = getTemplate("mailer-box")!;
    expect(tabs.filter((t) => t.kind === "wall").map((t) => [t.face, t.lock])).toEqual([["left", true], ["right", true]]);
    expect(locks!.map((l) => l.face)).toEqual(["base", "base", "base", "base"]);
  });

  it("has the flaps of the box Fiona drew", () => {
    // From her file "My Mailer box": each flap's depth and slant as she set it.
    const drawn = [
      { face: "lid", edge: 2, kind: "tuck", depth: 19 },
      { face: "left", edge: 3, kind: "wall", lock: true },
      { face: "right", edge: 1, kind: "wall", lock: true },
      { face: "back", edge: 1, kind: "dust" },
      { face: "front", edge: 3, kind: "dust" },
      { face: "back", edge: 3, kind: "dust", mirror: true },
      { face: "front", edge: 1, kind: "dust", mirror: true },
    ];
    const { tabs } = getTemplate("mailer-box")!;
    expect(tabs).toHaveLength(drawn.length);
    expect(tabs).toEqual(expect.arrayContaining(drawn));
  });

  it("folds shut, every flap inside but the tabs, which go through the base", () => inside("mailer-box", 3.5));
  it("lies flat on an A4 sheet", () => expect(fitsA4("mailer-box")).toBe(true));
});

describe("the snaplock box", () => {
  it("is as big as the mailer box", () => {
    expect(sizeOf("snaplock-box")).toEqual(sizeOf("mailer-box"));
  });

  it("is made as Fiona's is: a snap-lock below, a tuck flap from the back on top, one glue tab", () => {
    expect(flaps("snaplock-box")).toEqual(["back tongue", "front notch", "left dust", "left glue", "left side", "lid tuck", "right dust", "right side"]);
  });

  it("stands on its foot: its walls go up from the table to its lid", () => {
    const pages = folded("snaplock-box");
    for (const wall of ["left", "front", "right", "back"]) expect(range(pages.get(wall)!)[2].map((z) => Math.round(z) + 0), wall).toEqual([-20, 0]);
    for (const p of pages.get("lid")!) expect(p[2]).toBeCloseTo(-20);
  });

  it("folds shut, every flap inside", () => inside("snaplock-box"));
  it("lies flat on an A4 sheet", () => expect(fitsA4("snaplock-box")).toBe(true));
});

describe("both low boxes", () => {
  it("are on the shelf, after the ones Fiona put in order", () => {
    expect(TEMPLATES.slice(-3, -1).map((t) => t.name)).toEqual(["Mailer box", "Snaplock box"]);
  });

  it("the mailer box as Fiona designed it, the croissant one picture, its pictures files of the site's own", () => {
    const pictures = mailerBoxDesign.lid.elements.flatMap((e) => (e.kind === "photo" ? [e.image!] : []));
    expect(pictures).toEqual(["/examples/mailer-box/stamp.webp", "/examples/mailer-box/croissant.webp"]);
    for (const src of pictures) expect(existsSync(`public${src}`), src).toBe(true);
    const words = EXAMPLE_DESIGNS["mailer-box"].lid.elements.flatMap((e) => (e.kind === "text" ? [e.text] : []));
    expect(words).toContain("Your Parcel");
  });

  it("come with an example design on every page", () => {
    for (const slug of ["mailer-box", "snaplock-box"]) expect(Object.keys(EXAMPLE_DESIGNS[slug]).sort()).toEqual(getTemplate(slug)!.faces.map((f) => f.id).sort());
  });
});
