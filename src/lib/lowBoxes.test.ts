import { describe, expect, it } from "vitest";
import { isFlap, withFlaps } from "./flaps";
import { apply, foldTransforms, netBounds, type Vec3 } from "./net";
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

const inside = (slug: string) => {
  const pages = folded(slug);
  const box = range([...pages].filter(([id]) => !isFlap(id)).flatMap(([, p]) => p));
  for (const [id, pts] of pages)
    if (isFlap(id))
      for (const p of pts)
        for (const i of [0, 1, 2]) {
          expect(p[i], id).toBeGreaterThan(box[i][0] - 0.5);
          expect(p[i], id).toBeLessThan(box[i][1] + 0.5);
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
    expect(flaps("mailer-box")).toEqual(["back glue", "back glue", "front glue", "front glue", "left dust", "lid tuck", "right dust"]);
    expect(getTemplate("mailer-box")!.profiles).toEqual([{ face: "front", edge: 0, profile: "thumb" }]);
  });

  it("folds shut, every flap inside", () => inside("mailer-box"));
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

  it("come with an example design on every page", () => {
    for (const slug of ["mailer-box", "snaplock-box"]) expect(Object.keys(EXAMPLE_DESIGNS[slug]).sort()).toEqual(getTemplate(slug)!.faces.map((f) => f.id).sort());
  });
});
