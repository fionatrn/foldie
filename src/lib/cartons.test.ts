import { describe, expect, it } from "vitest";
import { cartonNet, type CartonStyle, type Size } from "./cartons";
import { overlap } from "./depthOrder";
import { finishFrom, finishedTemplate } from "./finish";
import { flapPolygons, withFlaps } from "./flaps";
import { apply, classifyEdges, foldedSize, foldTransforms, tabOf, type NetTemplate, type Vec2 } from "./net";
import { netPieces } from "./pieces";
import { customToTemplate, type CustomNet } from "./templates";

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

const STYLES: CartonStyle[] = ["cube", "tuck", "snap", "gable", "mailer", "bakery"];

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

  it("snap-lock box: a tuck flap on top, the four flaps of a snap-lock below, its recess on a long wall", () => {
    const net = style("snap", [60, 40, 90]);
    expect(flaps(net)).toEqual(["dust", "dust", "glue", "snap", "snap", "snap", "snap", "tuck"]);
    const deep = style("snap", [40, 60, 90]);
    expect(deep.tabs.find((t) => t.part === "notch")!.face).toMatch(/left$|right$/);
  });

  it("gable box: two roofs meeting in a ridge, a handle with a hole on each, a gusset folding in under them at either end", () => {
    const net = style("gable", [100, 60, 60]);
    expect(net.windows).toHaveLength(2);
    // Glued along the walls' own seam and on up it alone: the ridge stays open.
    expect(flaps(net).filter((k) => k === "glue")).toHaveLength(2);
    const t = foldTransforms(net, 1);
    const gap = (p: number[], all: number[][]) => Math.min(...all.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])));
    const world = (id: string) => {
      const f = net.faces.find((x) => x.id.endsWith(id))!;
      return f.points.map((p) => apply(t.get(f.id)!, [p[0], p[1], 0]));
    };
    // The two handles stand upright against each other.
    const [one, two] = [world("handle-a"), world("handle-b")];
    for (const p of one) expect(Math.min(...two.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))).toBeLessThan(0.05);
    // The gussets' corners lie under the roofs, up to the ridge: all of it is one closed surface.
    const roofs = [...world("roof-a"), ...world("roof-b")];
    for (const id of ["gusset-a-1", "gusset-a-2", "gusset-b-1", "gusset-b-2"]) {
      const [tip, ...ends] = [...world(id)].sort((p, q) => gap(q, roofs) - gap(p, roofs));
      for (const p of ends) expect(gap(p, roofs), id).toBeLessThan(0.05);
      // The gusset's tip is on the ridge, half the depth in from the end.
      expect(gap(tip, roofs), id).toBeCloseTo(30, 1);
      expect(tip[2], id).toBeCloseTo(Math.min(...roofs.map((p) => p[2])), 1);
    }
    // The holes in them lie on each other too.
    const [h1, h2] = net.windows!.map((w) => apply(t.get(w.face)!, [w.x, w.y, 0]));
    h1.forEach((v, i) => expect(v).toBeCloseTo(h2[i], 1));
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
        expect(net.slots).toEqual([]);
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
