import { describe, expect, it } from "vitest";
import { flapPolygon, lockSlots, slotOutline, withFlaps } from "./flaps";
import { apply, foldTransforms, type NetTemplate, type Tab } from "./net";

/** A tray's front: the base and the front wall standing on it, 30 high; the wall's free top edge (edge 2) carries `tabs`. */
const tray = (tabs: Tab[]): NetTemplate => ({
  slug: "t",
  name: "t",
  blurb: "",
  root: "base",
  tabs,
  faces: [
    { id: "base", name: "Base", points: [[0, 0], [50, 0], [50, 50], [0, 50]] },
    { id: "front", name: "Front", points: [[0, 50], [50, 50], [50, 80], [0, 80]] },
  ],
});
const wall: Tab = { face: "front", edge: 2, kind: "wall" };
const front = tray([]).faces[1];

describe("a double wall flap", () => {
  it("is as high as its page from that edge, its sides drawn in a little at the far end so it clears the walls beside it", () => {
    const pts = flapPolygon(front, wall, [50, 80], [0, 80]);
    const ys = pts.map((p) => p[1]);
    expect(Math.max(...ys)).toBeCloseTo(110);
    const far = pts.filter((p) => Math.abs(p[1] - 110) < 1e-6).map((p) => p[0]);
    expect(Math.min(...far)).toBeGreaterThan(0.5);
    expect(Math.max(...far)).toBeLessThan(49.5);
  });

  it("with lock tabs, has two nubs on its far edge that go on past it", () => {
    const pts = flapPolygon(front, { ...wall, lock: true }, [50, 80], [0, 80]);
    const past = pts.filter((p) => p[1] > 110 + 1e-6);
    expect(Math.max(...past.map((p) => p[1]))).toBeCloseTo(112.5);
    // Two nubs: the points past the edge fall around x 15 and x 35.
    expect(past.some((p) => Math.abs(p[0] - 15) < 6)).toBe(true);
    expect(past.some((p) => Math.abs(p[0] - 35) < 6)).toBe(true);
    expect(past.some((p) => Math.abs(p[0] - 25) < 3)).toBe(false);
  });
});

describe("a double wall, folded", () => {
  it("folds back down the inside of its page, its far edge on the base", () => {
    const net = withFlaps(tray([wall]));
    const t = foldTransforms(net, 1);
    const at = (id: string) => net.faces.find((f) => f.id === id)!.points.map((p) => apply(t.get(id)!, [p[0], p[1], 0]));
    // The front wall stands at y 50, from z 0 up to z -30; the double wall lies against it and comes down to the floor.
    for (const p of at("front~2")) expect(p[1]).toBeCloseTo(50);
    expect(Math.max(...at("front~2").map((p) => p[2]))).toBeCloseTo(0);
    expect(Math.min(...at("front~2").map((p) => p[2]))).toBeCloseTo(-30);
  });
});

describe("a double wall's lock slots", () => {
  it("are cut in the base 0.3 mm off its fold to the wall and half a millimetre wide, as thin as paper is, one for each nub", () => {
    const slots = lockSlots(tray([{ ...wall, lock: true }]));
    expect(slots).toHaveLength(2);
    for (const s of slots) {
      expect(s.face).toBe("base");
      const ys = slotOutline(s).map((p) => p[1]);
      expect(Math.max(...ys)).toBeCloseTo(49.7);
      expect(Math.min(...ys)).toBeCloseTo(49.2);
    }
    const middles = slots.map((s) => (s.a[0] + s.b[0]) / 2).sort((x, y) => x - y);
    expect(middles[0]).toBeCloseTo(15);
    expect(middles[1]).toBeCloseTo(35);
  });

  it("are not cut for a double wall without lock tabs", () => {
    expect(lockSlots(tray([wall]))).toEqual([]);
  });
});
