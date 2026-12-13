import { describe, expect, it } from "vitest";
import { lockSlots, withFlaps } from "./flaps";
import { flapPolygon, foldTransforms, type Face, type NetTemplate, type Tab } from "./net";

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

describe("a lock tab", () => {
  it("is a narrow tab in the middle of its edge, standing off the page", () => {
    const inner: Face = tray([]).faces[2];
    const tab = flapPolygon(inner, lock, [50, 110], [0, 110]);
    const xs = tab.filter((p) => p[1] > 110 + 1e-6).map((p) => p[0]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(15 - 1e-6);
    expect(Math.max(...xs)).toBeLessThanOrEqual(35 + 1e-6);
    expect(Math.max(...tab.map((p) => p[1]))).toBeCloseTo(116);
  });

  it("folds on with its page, straight on from it, so it goes through what its edge comes to rest on", () => {
    const net = withFlaps(tray([lock]));
    const t = foldTransforms(net, 1);
    const tab = t.get("inner~2")!;
    // The walls fold up from the base towards -z; the inner wall comes back down the front and the tab goes on, out through the floor (past z 0).
    const tip = net.faces.find((f) => f.id === "inner~2")!.points.map((p) => tab[8] * p[0] + tab[9] * p[1] + tab[11]);
    expect(Math.max(...tip)).toBeGreaterThan(5);
  });
});

describe("lockSlots", () => {
  it("cuts a slot for a lock tab where its edge comes to rest on another page: here the base, along its fold to the front", () => {
    const slots = lockSlots(tray([lock]));
    expect(slots).toHaveLength(1);
    const [slot] = slots;
    expect(slot.face).toBe("base");
    for (const p of [slot.a, slot.b]) expect(p[1]).toBeCloseTo(50);
    const xs = [slot.a[0], slot.b[0]].sort((a, b) => a - b);
    // As wide as the tab, and a little more, so it goes in.
    expect(xs[0]).toBeCloseTo(14.5);
    expect(xs[1]).toBeCloseTo(35.5);
  });

  it("cuts none where the tab's edge comes to rest on nothing", () => {
    expect(lockSlots(tray([lock], 90))).toEqual([]);
  });

  it("cuts none for other flaps", () => {
    expect(lockSlots(tray([{ face: "inner", edge: 2, kind: "tuck" }]))).toEqual([]);
  });
});
