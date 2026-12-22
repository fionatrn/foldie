import { describe, expect, it } from "vitest";
import { boxesOf } from "./boxes";
import { newCarton, type CartonStyle, type Size } from "./cartons";
import { setClosure } from "./closures";
import { overlap } from "./depthOrder";
import { finishFrom, finishedTemplate } from "./finish";
import { apply, foldedSize, netBounds, type Vec3 } from "./net";
import { addObject, freeObject, lidOn, objectOf, removeObject, resizeObject, setObjectEnd, turnObjectEnd } from "./objects";
import { addPiece, holdStill, keepFolds, netPieces, pieceNet, placed } from "./pieces";
import { cubeCustomNet, customToTemplate, emptyCustomNet, removePages, type CustomNet } from "./templates";
import { sleeve } from "./testNets";

const STYLES: CartonStyle[] = ["cube", "tuck", "tuck-notch", "snap", "gable", "mailer", "bakery"];
/** The box round page ids matching `which`, as it stands in the editor: lowest and highest corner. */
const box = (net: CustomNet, which: RegExp): [Vec3, Vec3] => {
  const t = customToTemplate(net);
  const at = placed(t);
  const ps = t.faces.filter((f) => which.test(f.id)).flatMap((f) => f.points.map((p) => apply(at.get(f.id)!, [p[0], p[1], 0])));
  return [0, 1].map((k) => [0, 1, 2].map((i) => (k ? Math.max : Math.min)(...ps.map((p) => p[i])))) as [Vec3, Vec3];
};
const WALLS = /-(front|back|left|right)$/;
const sizeOf = (net: CustomNet): number[] => {
  const [lo, hi] = box(net, WALLS);
  return hi.map((v, i) => Math.round((v - lo[i]) * 10) / 10);
};
const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 1));

describe("an object put into a net", () => {
  for (const style of STYLES)
    it(`${style}: a piece of its own beside the rest, standing on the table`, () => {
      const { net, id } = addObject(cubeCustomNet(), style);
      const t = customToTemplate(net);
      expect(netPieces(t)).toHaveLength(2);
      expect(objectOf(net, `${id}-front`)?.style).toBe(style);
      expect(objectOf(net, "c2_2")).toBeNull();
      const [w, d, h] = newCarton(style, "x").size;
      near(sizeOf(net), [w, d, h]);
      // On the table, and clear of the cube.
      const [lo, hi] = box(net, WALLS);
      expect(hi[2]).toBeCloseTo(0);
      expect(lo[0]).toBeGreaterThan(box(net, /^c/)[1][0]);
      // The rest is as it was.
      expect(Object.keys(cubeCustomNet().pages).every((k) => net.pages[k])).toBe(true);
    });
});

describe("an object pulled to size", () => {
  const snap = () => addObject(cubeCustomNet(), "snap");

  it("grows on the side pulled, the one across staying where it is", () => {
    const { net, id } = snap();
    const [lo, hi] = box(net, WALLS);
    const right = resizeObject(net, id, "right", 90);
    near(sizeOf(right), [90, 40, 80]);
    expect(box(right, WALLS)[0][0]).toBeCloseTo(lo[0]);
    const left = resizeObject(net, id, "left", 90);
    expect(box(left, WALLS)[1][0]).toBeCloseTo(hi[0]);
    const front = resizeObject(net, id, "front", 55);
    near(sizeOf(front), [60, 55, 80]);
    expect(box(front, WALLS)[1][1]).toBeCloseTo(hi[1]);
    const back = resizeObject(net, id, "back", 55);
    expect(box(back, WALLS)[0][1]).toBeCloseTo(lo[1]);
    const top = resizeObject(net, id, "top", 120);
    near(sizeOf(top), [60, 40, 120]);
    expect(box(top, WALLS)[1][2]).toBeCloseTo(0);
  });

  it("works every flap out again, its recess moving to what is the long wall now", () => {
    const { net, id } = snap();
    const t = customToTemplate(resizeObject(net, id, "front", 90));
    expect(t.tabs.filter((x) => x.kind === "snap")).toHaveLength(4);
    expect(t.tabs.find((x) => x.part === "notch")!.face).toMatch(/-(left|right)$/);
  });

  it("goes no smaller than it can be made, and no bigger than makes sense", () => {
    const { net, id } = snap();
    near(sizeOf(resizeObject(net, id, "right", 3)), [20, 40, 80]);
    near(sizeOf(resizeObject(net, id, "top", 9999)), [60, 40, 400]);
  });

  it("keeps turned and moved as it was put", () => {
    const { net, id } = snap();
    const root = customToTemplate(net).pieces!.find((p) => p.root.startsWith(id))!.root;
    // A quarter turn over the table.
    const turned: CustomNet = { ...net, poses: { ...net.poses, [root]: [0, -1, 0, 10, 1, 0, 0, 20, 0, 0, 1, 0] } };
    const [lo, hi] = box(turned, WALLS);
    const next = resizeObject(turned, id, "right", 90);
    near(sizeOf(next), [40, 90, 80]);
    const [lo2, hi2] = box(next, WALLS);
    near([lo2[0], hi2[0], lo2[1]], [lo[0], hi[0], lo[1]]);
  });

  it("makes room on the flat net: nothing of another piece lies under it, and that piece stays on the table where it was", () => {
    const one = addObject(emptyCustomNet(), "mailer");
    const two = addObject(one.net, "tuck");
    const other = new RegExp(`^${two.id}-`);
    const before = box(two.net, other);
    const net = resizeObject(two.net, one.id, "right", 300);
    const t = customToTemplate(net);
    const [a, b] = [one.id, two.id].map((id) => t.faces.filter((f) => f.id.startsWith(`${id}-`)));
    expect(a.some((f) => b.some((g) => overlap(f.points, g.points, 0.01)))).toBe(false);
    box(net, other).forEach((p, i) => near(p, before[i]));
  });
});

describe("an object's ends", () => {
  it("changes its top, its size and place staying", () => {
    const { net, id } = addObject(cubeCustomNet(), "tuck");
    const gable = setObjectEnd(net, id, "top", "gable");
    expect(gable.pages[`${id}-handle-a`]).toBeDefined();
    // Cut round where its handle is, as laid out on its own.
    expect(Object.keys(gable.rounds ?? {}).length).toBeGreaterThan(0);
    expect(Object.keys(gable.rounds!).every((k) => gable.points[k])).toBe(true);
    near(box(gable, WALLS).flat(), box(net, WALLS).flat());
    const open = setObjectEnd(gable, id, "top", "open");
    expect(Object.keys(open.pages).filter((k) => /top|roof|handle|gable/.test(k))).toEqual([]);
    expect(open.holes ?? []).toEqual([]);
    expect(Object.keys(open.rounds ?? {})).toEqual([]);
  });

  it("changes the bottom of a tray to a snap-lock, standing where it stood", () => {
    const { net, id } = addObject(cubeCustomNet(), "mailer");
    const next = setObjectEnd(net, id, "bottom", "snap");
    expect(customToTemplate(next).tabs.filter((t) => t.kind === "snap")).toHaveLength(4);
    near(box(next, WALLS).flat(), box(net, WALLS).flat());
  });

  it("turns a closure on to the next wall, the box staying", () => {
    const { net, id } = addObject(cubeCustomNet(), "tuck");
    for (const end of ["top", "bottom"] as const) {
      const next = turnObjectEnd(net, id, end);
      expect(objectOf(next, `${id}-front`)![end].side).toBe((objectOf(net, `${id}-front`)![end].side + 1) % 4);
      near(box(next, WALLS).flat(), box(net, WALLS).flat());
    }
  });

  it("turns a snap-lock on to the other long wall", () => {
    const { net, id } = addObject(cubeCustomNet(), "snap");
    const notch = (n: CustomNet) => customToTemplate(n).tabs.find((t) => t.part === "notch")!.face.split("-").pop();
    expect([notch(net), notch(turnObjectEnd(net, id, "bottom"))].sort()).toEqual(["back", "front"]);
  });

  // Every top on every bottom, at a size as it comes and a deep one.
  for (const size of [[60, 40, 50], [40, 70, 30]] as Size[])
    it(`fits any top on any bottom, turned any way, at ${size.join(" × ")} mm`, () => {
      const base = addObject(emptyCustomNet(), "tuck");
      const sized = (["right", "back", "top"] as const).reduce((n, s, i) => resizeObject(n, base.id, s, size[i]), base.net);
      for (const bottom of ["tuck", "snap", "tray", "plain"] as const)
        for (const top of ["tuck", "gable", "mailer", "bakery", "plain", "open"] as const) {
          let net = setObjectEnd(setObjectEnd(sized, base.id, "bottom", bottom), base.id, "top", top);
          for (let turn = 0; turn < 4; turn++) {
            const t = finishedTemplate(net, finishFrom(net));
            const own = pieceNet(t, netPieces(t).find((p) => p.faces.includes(`${base.id}-front`))!.root);
            const clash = own.faces.flatMap((f, i) => own.faces.slice(i + 1).flatMap((g) => (overlap(f.points, g.points, 0.02) ? [`${f.id} ${g.id}`] : [])));
            expect(clash, `${top} on ${bottom}, turned ${turn}`).toEqual([]);
            // Only a gable's handles go through anything: the two flaps leaning in.
            expect(own.slots!.map((l) => l.face.slice(base.id.length)).sort(), `${top} on ${bottom}, turned ${turn}`).toEqual(top === "gable" ? ["-gable-a", "-gable-b"] : []);
            near(sizeOf(net), size);
            net = turnObjectEnd(net, base.id, "top");
          }
        }
    });
});

describe("letting an object go", () => {
  for (const style of STYLES)
    it(`Edit freely makes a ${style} an ordinary net: the same pages and flaps, no longer worked out`, () => {
      const { net, id } = addObject(cubeCustomNet(), style);
      const free = freeObject(net, id);
      expect(free.objects ?? []).toEqual([]);
      expect(objectOf(free, `${id}-front`)).toBeNull();
      expect(customToTemplate(free)).toEqual(customToTemplate(net));
      expect(resizeObject(free, id, "right", 200)).toBe(free);
    });

  for (const style of ["snap", "gable"] as const)
    it(`a ${style} let go folds round any of its pages, nothing moving`, () => {
      const { net, id } = addObject(cubeCustomNet(), style);
      const free = freeObject(net, id);
      const all = (n: CustomNet) => Object.keys(free.pages).flatMap((k) => box(n, new RegExp(`^${k}$`)).flat());
      const held = holdStill(free, `${id}-left`, `${id}-back`);
      expect(held).not.toBe(free);
      near(all(held), all(free));
    });

  it("a gable let go keeps standing as pages are taken off it", () => {
    const { net, id } = addObject(cubeCustomNet(), "gable");
    const free = freeObject(net, id);
    const fewer = keepFolds(free, removePages(free, [`${id}-roof-a`, `${id}-handle-a`]));
    for (const k of Object.keys(fewer.pages)) near(box(fewer, new RegExp(`^${k}$`)).flat(), box(free, new RegExp(`^${k}$`)).flat());
  });

  it("its bin takes all of it away, and nothing else", () => {
    const cube = cubeCustomNet();
    const { net, id } = addObject(cube, "gable");
    const gone = removeObject(net, id);
    expect(gone.pages).toEqual(cube.pages);
    expect(gone.points).toEqual(cube.points);
    expect([gone.objects, gone.flaps, gone.holes, gone.closures].every((x) => !x?.length)).toBe(true);
    expect(Object.keys(gone.poses ?? {})).toEqual([]);
  });
});

it("an object alone is as big as asked wherever the template is shown", () => {
  const { net, id } = addObject(emptyCustomNet(), "snap");
  const t = customToTemplate(net);
  expect(foldedSize({ ...t, faces: t.faces.filter((f) => f.id.startsWith(id)), root: `${id}-front` })).toEqual([60, 40, 80]);
});

it("a page added beside an object lies clear of its flaps too", () => {
  const { net } = addObject(emptyCustomNet(), "mailer");
  const { net: more, id } = addPiece(net);
  const left = Math.min(...more.pages[id].corners.map((c) => more.points[c][0]));
  expect(left).toBeGreaterThan(netBounds(customToTemplate(net)).maxX);
});

describe("a box built by hand given a gable or a mailer's lid", () => {
  const upEnd = (net: CustomNet) => {
    const t = customToTemplate(net);
    const world = placed(t);
    const ends = boxesOf(t).flatMap((b) => b.ends);
    const high = (e: (typeof ends)[number]) => Math.min(...e.edges.map((x) => -apply(world.get(x.face)!, [x.a[0], x.a[1], 0])[2]));
    const best = ends.sort((a, b) => high(b) - high(a))[0].edges[0];
    return { page: best.face, edge: best.edge };
  };

  it("becomes a box worked out from its size, the walls staying where they stood", () => {
    const cube = cubeCustomNet();
    const made = lidOn(cube, upEnd(cube), "gable");
    if (typeof made === "string") throw new Error(made);
    const [o] = made.net.objects!;
    expect(o).toMatchObject({ id: made.id, size: [50, 50, 50], top: { kind: "gable" } });
    expect(Object.keys(made.net.pages).every((k) => k.startsWith(`${o.id}-`))).toBe(true);
    near(box(made.net, WALLS).flat(), box(cube, /./).flat());
    // Turned into place, never mirrored: its printed side stays outside.
    const m = made.net.poses![made.net.root];
    expect(m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8])).toBeCloseTo(1, 3);
    // Its handle up on top of it, not beside or under it.
    const t = customToTemplate(made.net);
    const handle = t.faces.find((f) => f.id === `${o.id}-handle-a`)!;
    const up = handle.points.map((p) => -apply(placed(t).get(handle.id)!, [p[0], p[1], 0])[2]);
    expect(Math.min(...up)).toBeCloseTo(50, 1);
    expect(Math.max(...up)).toBeGreaterThan(60);
  });

  it("works on four walls alone, leaving the bottom open", () => {
    const made = lidOn(sleeve(), { page: "w0", edge: 0 }, "gable");
    if (typeof made === "string") throw new Error(made);
    expect(made.net.objects![0].bottom.kind).toBe("open");
    near(box(made.net, WALLS).flat(), box(sleeve(), /./).flat());
  });

  it("can have a mailer's lid instead, tucking in at the front, whatever closes it below", () => {
    const cube = cubeCustomNet();
    const made = lidOn(cube, upEnd(cube), "mailer");
    if (typeof made === "string") throw new Error(made);
    expect(made.net.objects![0]).toMatchObject({ size: [50, 50, 50], top: { kind: "mailer" }, bottom: { kind: "plain" } });
    near(box(made.net, WALLS).flat(), box(cube, /./).flat());
    expect(customToTemplate(made.net).tabs.filter((t) => t.face === `${made.id}-top`).map((t) => t.kind).sort()).toEqual(["dust", "dust", "tuck"]);
  });

  it("keeps a snap-lock or tuck flap below", () => {
    for (const kind of ["snap", "tuck"] as const) {
      const closed = setClosure(sleeve(), { page: "w0", edge: 2 }, kind);
      if (typeof closed === "string") throw new Error(closed);
      const made = lidOn(closed, { page: "w0", edge: 0 }, "gable");
      if (typeof made === "string") throw new Error(made);
      expect(made.net.objects![0].bottom.kind).toBe(kind);
    }
  });

  it("replaces the gable of a box let go before", () => {
    const { net, id } = addObject(emptyCustomNet(), "gable");
    const made = lidOn(freeObject(net, id), { page: `${id}-front`, edge: 0 }, "gable");
    if (typeof made === "string") throw new Error(made);
    expect(made.net.objects![0]).toMatchObject({ size: [90, 60, 30], bottom: { kind: "snap" } });
    expect(Object.keys(made.net.pages).filter((k) => /handle/.test(k))).toHaveLength(2);
    near(box(made.net, WALLS).flat(), box(net, WALLS).flat());
  });

  it("says why not where another page hangs on the box, or there are no four walls", () => {
    const four = sleeve();
    const flag: CustomNet = { ...four, points: { ...four.points, f0: [-30, 0], f1: [-30, 60] }, pages: { ...four.pages, flag: { corners: ["f0", "t0", "b0", "f1"], fold: 30 } } };
    expect(typeof lidOn(flag, { page: "w0", edge: 0 }, "gable")).toBe("string");
    expect(typeof lidOn(emptyCustomNet(), { page: "c2_2", edge: 0 }, "gable")).toBe("string");
  });
});

it("an object's bottom taken away leaves it standing where it stood, and pulls to size as before", () => {
  const { net, id } = addObject(cubeCustomNet(), "gable");
  const open = setObjectEnd(net, id, "bottom", "open");
  expect(customToTemplate(open).tabs.filter((t) => t.kind === "snap")).toEqual([]);
  near(box(open, WALLS).flat(), box(net, WALLS).flat());
  expect(objectOf(resizeObject(open, id, "right", 120), `${id}-front`)!.size).toEqual([120, 60, 30]);
});
