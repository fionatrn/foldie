import { describe, expect, it } from "vitest";
import { cartonNet, type BottomKind, type CartonStyle, type Size, type TopKind } from "./cartons";
import { setClosure, turnClosure, type EndRef } from "./closures";
import { flapId, withFlaps, withStandingWalls } from "./flaps";
import { apply, type Vec3 } from "./net";
import { openingAt, standOpen } from "./opening";
import { placed } from "./pieces";
import { customToTemplate, cubeCustomNet, type CustomNet } from "./templates";
import { sleeve } from "./testNets";

const ok = (net: CustomNet | string): CustomNet => {
  if (typeof net === "string") throw new Error(net);
  return net;
};
/** Every page's and flap's corners in the editor, with the end at `at` standing open; the shape stands up towards -z. */
const standing = (net: CustomNet, at: EndRef) => {
  const t = customToTemplate(net);
  const shown = standOpen(t, placed(t), openingAt(net, at)!);
  return new Map(withFlaps(t).faces.map((f) => [f.id, f.points.map((p) => apply(shown.get(f.id)!, [p[0], p[1], 0]))]));
};
const closed = (net: CustomNet) => {
  const t = customToTemplate(net);
  return new Map(t.faces.map((f) => [f.id, f.points.map((p) => apply(placed(t).get(f.id)!, [p[0], p[1], 0]))]));
};
const height = (ps: Vec3[]) => ps.map((p) => -p[2]);
const far = (ps: Vec3[], qs: Vec3[]) => Math.max(...ps.map((p, i) => Math.hypot(...p.map((v, k) => v - qs[i][k]))));
const box = (top: TopKind, bottom: BottomKind, size: Size = [60, 40, 80], side = 0, style: CartonStyle = "tuck") =>
  cartonNet(style, size, { top: { kind: top, side }, bottom: { kind: bottom, side: 2 } });
const WALLS = ["o-back", "o-left", "o-front", "o-right"];
const top = { page: "o-front", edge: 0 };
const bottom = { page: "o-front", edge: 2 };

describe("an end standing open", () => {
  it("a tuck flap swings up and back from the wall it hangs from, that edge and every wall staying put", () => {
    const net = box("tuck", "tuck");
    const [was, now] = [closed(net), standing(net, top)];
    for (const w of WALLS) expect(far(now.get(w)!, was.get(w)!), w).toBeLessThan(0.01);
    // Closed it lies 80 mm up; open, two of its corners are still there, on the back wall, the other two well above.
    const lid = height(now.get("o-top")!).sort((a, b) => a - b);
    expect(lid[0]).toBeCloseTo(80);
    expect(lid[1]).toBeCloseTo(80);
    expect(lid[2]).toBeGreaterThan(110);
    expect(far(now.get("o-bottom")!, was.get("o-bottom")!)).toBeLessThan(0.01);
  });

  it("a tuck flap below hangs down from its wall, also where the whole box folds round its page", () => {
    const net = box("tuck", "tuck");
    expect(net.root).toBe("o-bottom");
    const [was, now] = [closed(net), standing(net, bottom)];
    for (const w of [...WALLS, "o-top"]) expect(far(now.get(w)!, was.get(w)!), w).toBeLessThan(0.01);
    const lid = height(now.get("o-bottom")!).sort((a, b) => b - a);
    expect(lid[1]).toBeCloseTo(0);
    expect(lid[2]).toBeLessThan(-30);
  });

  it("shows its dust flaps on the walls either side of it, and moves with it as it is turned", () => {
    const net = ok(setClosure(cubeCustomNet(), { page: "c2_2", edge: 0 }, "tuck"));
    const at = net.closures![0];
    for (const n of [net, ok(turnClosure(net, at))]) {
      const c = n.closures![0];
      const now = standing(n, c);
      const lid = n.pages.c2_1 ? "c2_1" : Object.keys(n.pages).find((id) => !cubeCustomNet().pages[id])!;
      // The two corners it keeps are its wall's.
      const wall = now.get(c.page)!;
      const kept = now.get(lid)!.filter((p) => wall.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.05));
      expect(kept).toHaveLength(2);
      expect([...now.keys()].filter((id) => id.includes("~"))).toHaveLength(3);
    }
  });

  it("a mailer's lid put on a net swings up from its wall, the walls keeping still", () => {
    const net = ok(setClosure(cubeCustomNet(), { page: "c2_2", edge: 0 }, "mailer"));
    const [was, now] = [closed(net), standing(net, net.closures![0])];
    for (const id of Object.keys(net.pages).filter((k) => k !== "c2_1")) expect(far(now.get(id)!, was.get(id)!), id).toBeLessThan(0.05);
    expect(far(now.get("c2_1")!, was.get("c2_1")!)).toBeGreaterThan(20);
  });

  it("a gable put on a net stands open straight up, the walls keeping still", () => {
    const net = ok(setClosure(cubeCustomNet(), { page: "c2_2", edge: 0 }, "gable"));
    const [was, now] = [closed(net), standing(net, net.closures![0])];
    const walls = ["c2_2", "c2_3", "c2_4", "c1_2", "c3_2"];
    for (const id of walls) expect(far(now.get(id)!, was.get(id)!), id).toBeLessThan(0.05);
    for (const id of Object.keys(net.pages).filter((k) => !walls.includes(k))) expect(far(now.get(id)!, was.get(id)!), id).toBeGreaterThan(5);
  });

  it("a snap-lock's four flaps hang down, each from its own wall", () => {
    const net = ok(setClosure(sleeve(), { page: "w0", edge: 2 }, "snap"));
    const at = { page: "w0", edge: 2 };
    const [was, now] = [closed(net), standing(net, at)];
    for (const w of ["w0", "w1", "w2", "w3"]) {
      expect(far(now.get(w)!, was.get(w)!), w).toBeLessThan(0.01);
      const wall = now.get(w)!;
      const flap = now.get(flapId(w, 2))!;
      const edge = [wall[2], wall[3]];
      // On from the wall, away from the box: farther from the wall's other edge than its own depth would reach folded in.
      const away = (p: Vec3) => p.reduce((s, v, i) => s + (v - edge[0][i]) * (wall[2][i] - wall[1][i]), 0) / 60;
      expect(Math.max(...flap.map(away)), w).toBeGreaterThan(15);
      expect(flap.filter((p) => edge.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.1)), w).toHaveLength(2);
    }
  });

  it("a mailer's and a bakery box's lid swings up whole, its rims with it", () => {
    for (const kind of ["mailer", "bakery"] as const) {
      const net = box(kind, "tray", [90, 70, 25]);
      const [was, now] = [closed(net), standing(net, top)];
      for (const w of [...WALLS, "o-bottom"]) expect(far(now.get(w)!, was.get(w)!), `${kind} ${w}`).toBeLessThan(0.05);
      expect(Math.max(...height(now.get("o-top")!)), kind).toBeGreaterThan(80);
      if (kind === "bakery") expect(Math.max(...height(now.get("o-top-front")!))).toBeGreaterThan(80);
    }
  });

  it("a gable stands open: roofs, handles and the flaps beside them straight up from their walls", () => {
    for (const [bottom, size, side] of [["snap", [90, 60, 30], 0], ["tray", [80, 50, 50], 0], ["tuck", [50, 50, 50], 1]] as [BottomKind, Size, number][]) {
      const net = box("gable", bottom, size, side);
      const [was, now] = [closed(net), standing(net, top)];
      for (const w of WALLS) expect(far(now.get(w)!, was.get(w)!), w).toBeLessThan(0.05);
      // Seen from above, nothing leaves the four walls' lines.
      const corners = WALLS.flatMap((w) => now.get(w)!);
      const [xs, ys] = [0, 1].map((k) => corners.map((p) => p[k]));
      const off = ([x, y]: Vec3) => Math.min(...[Math.min(...xs), Math.max(...xs)].map((v) => Math.abs(x - v)), ...[Math.min(...ys), Math.max(...ys)].map((v) => Math.abs(y - v)));
      const parts = [...now].filter(([id]) => /roof|handle|gable/.test(id));
      expect(parts).toHaveLength(6);
      for (const [id, ps] of parts) {
        for (const p of ps) expect(off(p), `${id} on ${bottom}`).toBeLessThan(0.1);
        expect(Math.min(...height(ps)), id).toBeGreaterThan(size[2] - 0.1);
      }
    }
  });

  it("leaves a glued page, a base and an open end as they are", () => {
    const at = (net: CustomNet, end: EndRef) => openingAt(net, end);
    expect(at(cubeCustomNet(), { page: "c2_2", edge: 0 })).toBeNull();
    expect(at(sleeve(), { page: "w0", edge: 2 })).toBeNull();
    expect(at(box("plain", "plain"), top)).toBeNull();
    expect(at(box("open", "tray"), top)).toBeNull();
    expect(at(box("mailer", "tray"), bottom)).toBeNull();
  });
});

describe("a mailer box standing open", () => {
  for (const kind of ["mailer", "tuck-notch"] as const)
    it(`shows both double walls under a ${kind} lid, each upright a little inside its own wall, joined to it by a rim`, () => {
      const net = box(kind, "tray", [90, 70, 25], 0, "mailer");
      const made = customToTemplate(net);
      // As the editor shows it: the nubs, down through the base, left off.
      const t = { ...made, tabs: made.tabs.map((tab) => ({ ...tab, lock: undefined })) };
      const sides = withStandingWalls(t);
      const now = standOpen(t, placed(sides), openingAt(net, top)!);
      const at = (id: string) => sides.faces.find((f) => f.id === id)!.points.map((p) => apply(now.get(id)!, [p[0], p[1], 0]));
      const xs = (id: string) => at(id).map((p) => p[0]);
      const middle = (Math.min(...xs("o-bottom")) + Math.max(...xs("o-bottom"))) / 2;
      for (const w of ["o-left", "o-right"]) {
        const inner = xs(flapId(w, 0));
        expect(Math.max(...inner) - Math.min(...inner), w).toBeLessThan(0.1);
        const off = Math.abs(xs(w)[0] - middle) - Math.abs(inner[0] - middle);
        // Its own layer adds a hair.
        expect(off, w).toBeCloseTo(0.3, 1);
        // The dust flaps of the front and back lie between the two, not through the inner one.
        const between = t.tabs.filter((x) => x.kind === "dust" && x.face !== "o-top").map((x) => xs(flapId(x.face, x.edge))).filter((x) => x.some((v) => Math.abs(v - xs(w)[0]) < 1));
        expect(between, w).toHaveLength(2);
        for (const x of between.flat()) {
          const inside = Math.abs(xs(w)[0] - middle) - Math.abs(x - middle);
          expect(inside, w).toBeGreaterThan(-0.01);
          expect(inside, w).toBeLessThan(off);
        }
        // From the rim down to the base.
        expect(Math.max(...height(at(flapId(w, 0)))), w).toBeCloseTo(25, 0);
        const rim = at(`${w}~${flapId(w, 0)}`);
        for (const h of height(rim)) expect(h, w).toBeCloseTo(25, 0);
      }
    });
});
