import { describe, expect, it } from "vitest";
import { cartonNet, type CartonStyle, type Size } from "./cartons";
import { overlap } from "./depthOrder";
import { finishFrom, finishedTemplate } from "./finish";
import { flapPolygons, withFlaps } from "./flaps";
import { apply, classifyEdges, foldedSize, foldTransforms, tabOf, type NetTemplate, type Vec2 } from "./net";
import { netPieces, placed } from "./pieces";
import { customToTemplate, type CustomNet } from "./templates";
import { windowOutline } from "./windows";

const made = (net: CustomNet) => finishedTemplate(net, finishFrom(net));
const style = (s: CartonStyle, size: Size) => made(cartonNet(s, size));
const len = (a: Vec2, b: Vec2) => Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 100) / 100;
/** The flaps of `net` by kind, sorted, glue tabs as "glue". */
const flaps = (net: NetTemplate) => net.tabs.map((t) => t.kind ?? "glue").sort();
/** How big page `id` is: along its first edge and across. */
const page = (net: NetTemplate, id: string) => {
  const p = net.faces.find((f) => f.id.endsWith(id))!.points;
  return [len(p[0], p[1]), len(p[1], p[2])];
};

const STYLES: CartonStyle[] = ["cube", "tuck", "tuck-notch", "snap", "gable", "mailer", "bakery"];

describe("a carton worked out from its width, depth and height", () => {
  it("tuck box: four walls and a lid and base on opposite walls, a tongue on each and dust flaps beside", () => {
    const net = style("tuck", [60, 40, 90]);
    expect([page(net, "front"), page(net, "back"), page(net, "left"), page(net, "right")]).toEqual([[60, 90], [60, 90], [40, 90], [40, 90]]);
    expect(page(net, "top")).toEqual([60, 40]);
    expect(page(net, "bottom")).toEqual([60, 40]);
    expect(flaps(net)).toEqual(["dust", "dust", "dust", "dust", "glue", "tuck", "tuck"]);
    // The lid folds on the back wall, the base on the front one.
    const folds = classifyEdges(net).flatMap((e) => (e.kind === "fold" ? [[e.face, e.other!.face].map((f) => f.replace(/^.*-/, "")).sort().join()] : []));
    expect(folds).toEqual(expect.arrayContaining(["back,top", "bottom,front"]));
  });

  it("tuck notch box: a tuck box with a thumb notch in the front, at the top", () => {
    const net = style("tuck-notch", [60, 40, 90]);
    expect(flaps(net)).toEqual(flaps(style("tuck", [60, 40, 90])));
    expect(net.profiles).toEqual([{ face: "o-front", edge: 0, profile: "thumb" }]);
  });

  it("snap-lock box: a tuck flap on top, the four flaps of a snap-lock below, its recess on a long wall", () => {
    const net = style("snap", [60, 40, 90]);
    expect(flaps(net)).toEqual(["dust", "dust", "glue", "snap", "snap", "snap", "snap", "tuck"]);
    const deep = style("snap", [40, 60, 90]);
    expect(deep.tabs.find((t) => t.part === "notch")!.face).toMatch(/left$|right$/);
  });

  it("gable box: a flat roof in two halves, a handle standing up from the middle on each, a flap leaning in over either short wall", () => {
    const net = made(cartonNet("gable", [90, 60, 30]));
    const t = placed(net);
    const world = (id: string) => {
      const f = net.faces.find((x) => x.id === `o-${id}`)!;
      // Up is -z.
      return f.points.map((p) => apply(t.get(f.id)!, [p[0], p[1], 0])).map(([x, y, z]) => [x, y, -z]);
    };
    const range = (id: string, k: number) => [Math.min, Math.max].map((m) => Math.round(m(...world(id).map((p) => p[k])) * 100) / 100 + 0);
    const floor = range("front", 2)[0];
    const [left, right] = [range("front", 0)[0], range("front", 0)[1]];
    const [front, back] = [range("left", 1)[0], range("left", 1)[1]];
    const middle = (front + back) / 2;
    // Each half of the roof lies level on the walls and ends in the middle.
    for (const id of ["roof-a", "roof-b"]) expect(range(id, 2), id).toEqual([floor + 30, floor + 30]);
    expect([range("roof-a", 1), range("roof-b", 1)].sort((p, q) => p[0] - q[0])).toEqual([[front, middle], [middle, back]]);
    // Both handles stand upright there, 34 mm high, one against the other.
    for (const id of ["handle-a", "handle-b"]) {
      expect(range(id, 1), id).toEqual([middle, middle]);
      expect(range(id, 2), id).toEqual([floor + 30, floor + 64]);
      expect(range(id, 0), id).toEqual([left, right]);
    }
    // The flaps over the short walls lean in, 26° off the roof, each from its own side.
    const lean = ["gable-a", "gable-b"].map((id) => ({ x: range(id, 0), up: range(id, 2) }));
    expect(lean.map((l) => l.x[0]).sort((p, q) => p - q)[0]).toBe(left);
    expect(lean.map((l) => l.x[1]).sort((p, q) => q - p)[0]).toBe(right);
    for (const { x, up } of lean) {
      expect(up[0]).toBe(floor + 30);
      expect((Math.atan2(up[1] - up[0], x[1] - x[0]) * 180) / Math.PI).toBeCloseTo(26, 0);
    }
    // Glued along the walls' own seam alone: the top opens. Below, the snap-lock.
    expect(flaps(net)).toEqual(["glue", "snap", "snap", "snap", "snap"]);
  });

  it("gable box: one slit up the middle of each leaning flap, for the ears of both handles", () => {
    const net = made(cartonNet("gable", [90, 60, 30]));
    expect(net.slots!.map((l) => l.face).sort()).toEqual(["o-gable-a", "o-gable-b"]);
    for (const { face, a, b } of net.slots!) {
      // The flap's fold is its first and last corner; the slit starts halfway along it and runs square to it.
      const p = net.faces.find((f) => f.id === face)!.points;
      const [from, to] = [p[0], p.at(-1)!];
      const mid: Vec2 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      const [low, high] = len(a, mid) < len(b, mid) ? [a, b] : [b, a];
      expect(len(low, mid), face).toBeLessThan(0.1);
      expect((high[0] - low[0]) * (to[0] - from[0]) + (high[1] - low[1]) * (to[1] - from[1]), face).toBeCloseTo(0, 1);
      // As far as the ear is wide, 14 mm, up the flap's slope of 26°.
      expect(len(low, high), face).toBeCloseTo(15.6, 1);
    }
  });

  it("gable box: a hole to carry it by through both handles, wider towards the box, on every bottom", () => {
    for (const bottom of ["snap", "tray"] as const)
      for (const side of [0, 1]) {
        const net = made(cartonNet("gable", [90, 60, 30], { top: { kind: "gable", side }, bottom: { kind: bottom, side: 2 } }));
        const t = placed(net);
        const holes = net.windows!.map((h) => windowOutline(h).map((p) => apply(t.get(h.face)!, [p[0], p[1], 0])));
        expect(holes, bottom).toHaveLength(2);
        const span = (ps: number[][], k: number) => Math.max(...ps.map((p) => p[k])) - Math.min(...ps.map((p) => p[k]));
        const up = (ps: number[][]) => ps.map((p) => -p[2] - 30);
        for (const hole of holes) {
          // 11 to 26 mm up the handle, 34 mm wide below and 6 less above.
          expect(Math.min(...up(hole))).toBeCloseTo(11, 1);
          expect(Math.max(...up(hole))).toBeCloseTo(26, 1);
          expect(span(hole, 0)).toBeCloseTo(34, 0);
          expect(span(hole.filter((_, i) => up(hole)[i] > 22), 0)).toBeLessThan(span(hole.filter((_, i) => up(hole)[i] < 15), 0) - 2);
        }
        // One lies on the other.
        for (const p of holes[0]) expect(Math.min(...holes[1].map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))).toBeLessThan(0.1);
      }
  });

  it("mailer box: a tray with double side walls locking in its base, ears between them, and a lid tucking in at the front", () => {
    const net = style("mailer", [120, 80, 30]);
    expect(page(net, "bottom")).toEqual([120, 80]);
    expect(net.tabs.filter((t) => t.kind === "wall" && t.lock).map((t) => t.face.replace(/^.*-/, "")).sort()).toEqual(["left", "right"]);
    expect(net.tabs.filter((t) => !t.kind)).toEqual([]);
    expect(net.tabs.filter((t) => t.kind === "tuck")).toHaveLength(1);
    // Two nubs on either side, each through a slot in the base.
    expect(net.locks).toHaveLength(4);
    expect(net.locks!.every((l) => l.face.endsWith("bottom"))).toBe(true);
  });

  it("bakery box: six glued corners, four on the tray and two on the lid, which locks at the front with a half-moon", () => {
    const net = style("bakery", [100, 100, 45]);
    expect(net.tabs.filter((t) => !t.kind)).toHaveLength(6);
    expect(net.moons).toHaveLength(1);
    expect(net.moons![0].face).toMatch(/front$/);
  });

  for (const s of STYLES)
    for (const size of [[80, 50, 100], [50, 50, 50], [40, 90, 60], [120, 100, 25], [200, 30, 40], [20, 20, 10], [30, 180, 15]] as Size[]) {
      it(`${s} at ${size.join(" × ")} mm is one piece that can be cut out flat, and as big as asked folded`, () => {
        const net = style(s, size);
        expect(netPieces(net)).toHaveLength(1);
        const faces = new Map(net.faces.map((f) => [f.id, f]));
        const parts = [
          ...net.faces.map((f) => ({ id: f.id, points: f.points })),
          ...classifyEdges(net).flatMap((e) => (e.kind === "tab" ? flapPolygons(faces.get(e.face)!, tabOf(net, e), e.a, e.b).map((points) => ({ id: `${e.face}~${e.edge}`, points })) : [])),
        ];
        const over = parts.flatMap((a, i) => parts.slice(i + 1).flatMap((b) => (overlap(a.points, b.points, 0.02) ? [`${a.id} over ${b.id}`] : [])));
        expect(over).toEqual([]);
        // Nothing passes through anything else, and a bakery box's lid always finds the front to lock on.
        // But a gable's handles, through the flaps leaning in at either end.
        expect(net.slots!.map((l) => l.face.replace(/^o-/, "")).sort()).toEqual(s === "gable" ? ["gable-a", "gable-b"] : []);
        expect(net.moons).toHaveLength(s === "bakery" ? 1 : 0);
        // Standing on its bottom: width, depth, height, a gable's roof on top of that.
        const [w, d, h] = foldedSize(net);
        expect([w, d]).toEqual([size[0], size[1]]);
        if (s === "gable") expect(h).toBeGreaterThan(size[2]);
        else expect(h).toBe(size[2]);
      });

      it(`${s} at ${size.join(" × ")} mm has no flap that comes out through a wall`, () => {
        const net = withFlaps(style(s, size));
        const t = foldTransforms(net, 1);
        const at = net.faces.flatMap((f) => f.points.map((p) => ({ id: f.id, p: apply(t.get(f.id)!, [p[0], p[1], 0]) })));
        const walls = at.filter((x) => /(front|back|left|right)$/.test(x.id));
        for (const k of s === "gable" ? [0, 1] : [0, 1, 2]) {
          const [lo, hi] = [Math.min(...walls.map((x) => x.p[k])), Math.max(...walls.map((x) => x.p[k]))];
          // A lock's nubs go through the base.
          const out = at.filter((x) => !/(left|right)~0$/.test(x.id) && (x.p[k] < lo - 0.1 || x.p[k] > hi + 0.1));
          expect(out.map((x) => x.id)).toEqual([]);
        }
      });
    }

  it("is a net like any other: every page of it named by a corner list, its closures kept to be changed", () => {
    const net = cartonNet("snap", [60, 40, 90]);
    expect(net.closures!.map((c) => c.kind).sort()).toEqual(["snap", "tuck"]);
    expect(customToTemplate(net).faces).toHaveLength(5);
  });
});

it("a mailer box is put down closed with a tuck flap and a thumb notch in its front", () => {
  expect(cartonNet("mailer", [90, 70, 25]).objects![0].top.kind).toBe("tuck-notch");
});

describe("a mailer box closed with a tuck flap instead of its lid", () => {
  for (const kind of ["tuck", "tuck-notch"] as const)
    it(`keeps its double side walls, locking in the base, under a ${kind}`, () => {
      const net = made(cartonNet("mailer", [120, 80, 30], { top: { kind, side: 0 } }));
      const on = (k: string) => net.tabs.filter((t) => t.kind === k).map((t) => t.face.replace(/^.*-/, "")).sort();
      expect(on("wall")).toEqual(["left", "right"]);
      expect(net.tabs.filter((t) => t.kind === "wall").every((t) => t.lock)).toBe(true);
      expect(net.locks).toHaveLength(4);
      // Nothing is glued: the front's and back's flaps go between the double walls.
      expect(net.tabs.filter((t) => !t.kind)).toEqual([]);
      expect(on("tuck")).toEqual(["top"]);
      expect(on("dust")).toEqual(["back", "back", "front", "front"]);
      expect(net.profiles ?? []).toEqual(kind === "tuck-notch" ? [{ face: "o-front", edge: 0, profile: "thumb" }] : []);
    });
});
