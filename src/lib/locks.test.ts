import { describe, expect, it } from "vitest";
import { flapPolygons, lockSlots, SLOT_WIDTH, withFlaps } from "./flaps";
import { foldTransforms, type Face, type NetTemplate, type Tab, type Vec2 } from "./net";

/**
 * A tray's front with a double wall: the base, the front wall standing on it, and an inner wall folded back
 * (180°) down the inside of the front wall. The inner wall's free edge (edge 2) carries `tabs`.
 */
const tray = (tabs: Tab[], back = 180): NetTemplate => ({
  slug: "t",
  name: "t",
  blurb: "",
  root: "base",
  tabs,
  faces: [
    { id: "base", name: "Base", points: [[0, 0], [50, 0], [50, 50], [0, 50]] },
    { id: "front", name: "Front", points: [[0, 50], [50, 50], [50, 80], [0, 80]] },
    { id: "inner", name: "Inner", points: [[0, 80], [50, 80], [50, 110], [0, 110]], fold: back },
  ],
});
const lock: Tab = { face: "inner", edge: 2, kind: "lock" };

const width = (pts: Vec2[], y: number) => {
  const xs = pts.filter((p) => Math.abs(p[1] - y) < 1e-6).map((p) => p[0]);
  return Math.max(...xs) - Math.min(...xs);
};

describe("a lock tab", () => {
  it("is two small nubs on its edge, as on the heart tray box: each a trapezoid, its shoulders slanting in to a narrower tip", () => {
    const inner: Face = tray([]).faces[2];
    const nubs = flapPolygons(inner, lock, [50, 110], [0, 110]);
    expect(nubs).toHaveLength(2);
    const middles = nubs.map((n) => (Math.min(...n.map((p) => p[0])) + Math.max(...n.map((p) => p[0]))) / 2).sort((x, y) => x - y);
    expect(middles[0]).toBeCloseTo(15);
    expect(middles[1]).toBeCloseTo(35);
    for (const nub of nubs) {
      expect(width(nub, 110)).toBeCloseTo(11);
      expect(width(nub, 112.5)).toBeCloseTo(6);
      expect(Math.max(...nub.map((p) => p[1]))).toBeCloseTo(112.5);
    }
  });

  it("is one nub in the middle of a short edge", () => {
    const short: Face = { id: "s", name: "S", points: [[0, 0], [30, 0], [30, 20], [0, 20]] };
    const nubs = flapPolygons(short, { face: "s", edge: 2, kind: "lock" }, [30, 20], [0, 20]);
    expect(nubs).toHaveLength(1);
  });

  it("folds on with its page, straight on from it, so its nubs go through what its edge comes to rest on", () => {
    const net = withFlaps(tray([lock]));
    const t = foldTransforms(net, 1);
    for (const id of ["inner~2", "inner~2~1"]) {
      const m = t.get(id)!;
      const z = net.faces.find((f) => f.id === id)!.points.map((p) => m[8] * p[0] + m[9] * p[1] + m[11]);
      // The walls fold up from the base towards -z; the inner wall comes back down the front and the nubs go on, out through the floor (past z 0).
      expect(Math.max(...z)).toBeGreaterThan(2);
    }
  });
});

describe("lockSlots", () => {
  it("cuts a slot for each nub where the tab's edge comes to rest on another page: here the base, along its fold to the front", () => {
    const slots = lockSlots(tray([lock]));
    expect(slots).toHaveLength(2);
    for (const slot of slots) {
      expect(slot.face).toBe("base");
      for (const p of [slot.a, slot.b]) expect(p[1]).toBeCloseTo(50);
      // As long as the nub is wide at its base and a little more, so it goes in; as wide as two layers of card.
      expect(Math.abs(slot.b[0] - slot.a[0])).toBeCloseTo(12);
      expect(slot.width).toBeCloseTo(SLOT_WIDTH);
    }
    const middles = slots.map((s) => (s.a[0] + s.b[0]) / 2).sort((x, y) => x - y);
    expect(middles[0]).toBeCloseTo(15);
    expect(middles[1]).toBeCloseTo(35);
  });

  it("cuts none where the tab's edge comes to rest on nothing", () => {
    expect(lockSlots(tray([lock], 90))).toEqual([]);
  });

  it("cuts none for other flaps", () => {
    expect(lockSlots(tray([{ face: "inner", edge: 2, kind: "tuck" }]))).toEqual([]);
  });
});
