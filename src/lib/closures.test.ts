import { describe, expect, it } from "vitest";
import { boxOf, gablePages } from "./boxes";
import { closureAt, endAt, setClosure, settleClosures, turnClosure, turnsClosure } from "./closures";
import { apply, classifyEdges, type Tab, type Vec3 } from "./net";
import { netPieces, placed } from "./pieces";
import { sleeve } from "./testNets";
import { cubeCustomNet, customToTemplate, emptyCustomNet, overlaps, type CustomNet } from "./templates";

const ok = (net: CustomNet | string): CustomNet => {
  if (typeof net === "string") throw new Error(net);
  return net;
};
const kinds = (net: CustomNet) => customToTemplate(net).tabs.filter((t) => t.kind).map((t) => `${t.face}:${t.edge} ${t.part ?? t.kind}`).sort();
const glued = (net: CustomNet) => customToTemplate(net).tabs.filter((t) => !t.kind);
/** Where the corners of page `id` are in the editor, folded. */
const where = (net: CustomNet, id: string): Vec3[] => {
  const t = customToTemplate(net);
  return t.faces.find((f) => f.id === id)!.points.map((p) => apply(placed(t).get(id)!, [p[0], p[1], 0]));
};
const stay = (was: CustomNet, now: CustomNet, ids: string[]) => {
  for (const id of ids) {
    const [p, q] = [where(was, id), where(now, id)];
    p.forEach((c) => expect(Math.min(...q.map((d) => Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]))), id).toBeLessThan(0.05));
  }
};
const bottom = { page: "w0", edge: 2 };

describe("a snap-lock on an open end", () => {
  it("puts a flap on each wall: recess and tongue on the long ones, facing each other, the short ones between", () => {
    const net = ok(setClosure(sleeve(), bottom, "snap"));
    expect(kinds(net)).toEqual(["w0:2 notch", "w1:2 side", "w2:2 tongue", "w3:2 side"]);
    expect(Object.keys(net.pages)).toEqual(["w0", "w1", "w2", "w3"]);
    expect(closureAt(net, bottom)).toBe("snap");
    // Still glued into a ring; the other end left open.
    expect(glued(net)).toHaveLength(1);
    expect(closureAt(net, { page: "w0", edge: 0 })).toBeNull();
  });

  it("slants each short flap on the side of the recess", () => {
    const tabs = customToTemplate(ok(setClosure(sleeve(), bottom, "snap"))).tabs;
    // Along the bottom edges, right to left: w1 has the recess's wall at its left, its edge's end; w3 at its right.
    expect(tabs.find((t: Tab) => t.face === "w1")!.mirror ?? false).toBe(false);
    expect(tabs.find((t: Tab) => t.face === "w3" && t.kind)!.mirror).toBe(true);
  });

  it("goes on the long walls, whichever wall was asked about", () => {
    expect(kinds(ok(setClosure(sleeve(), { page: "w1", edge: 2 }, "snap"))).filter((k) => /notch|tongue/.test(k)).map((k) => k[1])).toEqual(expect.arrayContaining(["0", "2"]));
  });

  it("turns so that recess and tongue change places", () => {
    const net = ok(turnClosure(ok(setClosure(sleeve(), bottom, "snap")), bottom));
    expect(kinds(net)).toEqual(["w0:2 tongue", "w1:2 side", "w2:2 notch", "w3:2 side"]);
  });

  it("comes off again", () => {
    const net = ok(setClosure(ok(setClosure(sleeve(), bottom, "snap")), bottom, null));
    expect(net.closures ?? []).toEqual([]);
    expect(kinds(net)).toEqual([]);
  });

  it("is worked out again as the walls change, and goes where they no longer fit", () => {
    const net = ok(setClosure(sleeve(), bottom, "snap"));
    const wider = { ...sleeve([90, 50, 90, 50]), closures: net.closures };
    expect(customToTemplate(wider).tabs.find((t) => t.part === "side")!.across).toBeCloseTo(90);
    const off = { ...net, points: { ...net.points, b4: [260, 70] as [number, number] } };
    expect(kinds(off)).toEqual([]);
    expect(settleClosures(off).closures ?? []).toEqual([]);
    expect(settleClosures(net)).toBe(net);
  });

  it("is not made on an opening too small to cut its hooks out", () => {
    expect(typeof setClosure(sleeve([80, 15, 80, 15]), bottom, "snap")).toBe("string");
  });
});

describe("a snap-lock where a page closes the end", () => {
  it("makes the page give way, the rest staying where it is", () => {
    const cube = cubeCustomNet();
    const net = ok(setClosure(cube, { page: "c2_2", edge: 0 }, "snap"));
    expect(net.pages.c2_1).toBeUndefined();
    expect(kinds(net)).toHaveLength(4);
    stay(cube, net, ["c2_2", "c2_3", "c2_4", "c1_2", "c3_2"]);
  });

  it("also where the walls hang on that page: the wall cut loose is hung on its neighbour, in one piece still", () => {
    const cube = cubeCustomNet();
    expect(endAt(cube, { page: "c2_2", edge: 2 })!.cover).toBe("c2_3");
    const net = ok(setClosure(cube, { page: "c2_2", edge: 2 }, "snap"));
    expect(net.pages.c2_3).toBeUndefined();
    const t = customToTemplate(net);
    expect(netPieces(t)).toHaveLength(1);
    expect(overlaps(net)).toBe(false);
    expect(kinds(net)).toHaveLength(4);
    // A row of four walls, folded at three corners and glued at one, the top on one of them.
    expect(classifyEdges(t).filter((e) => e.kind === "fold")).toHaveLength(4);
    stay(cube, net, ["c2_1", "c2_2", "c2_4", "c1_2", "c3_2"]);
    expect(boxOf(t, "c2_2")!.ends.map((e) => e.cover).sort()).toEqual([null, "c2_1"].sort());
  });

  it("closes both ends of a cube, one after the other", () => {
    const one = ok(setClosure(cubeCustomNet(), { page: "c2_2", edge: 2 }, "snap"));
    const net = ok(setClosure(one, { page: "c2_2", edge: 0 }, "snap"));
    expect(Object.keys(net.pages).sort()).toEqual(["c1_2", "c2_2", "c2_4", "c3_2"]);
    expect(kinds(net)).toHaveLength(8);
  });
});

describe("a tuck flap closing an end", () => {
  it("hangs a page on one wall, a tongue on its far edge and a dust flap on the wall at either side", () => {
    const net = ok(setClosure(sleeve(), bottom, "tuck"));
    const page = endAt(net, bottom)!.cover!;
    expect(page).toBeTruthy();
    expect(kinds(net)).toEqual([expect.stringMatching(new RegExp(`^${page}:\\d tuck$`)), "w1:2 dust", "w3:2 dust"].sort((a, b) => String(a).localeCompare(String(b))));
    // Nothing of it is glued: only the walls' own seam.
    expect(glued(net)).toHaveLength(1);
    expect(closureAt(net, bottom)).toBe("tuck");
  });

  it("keeps the page that already closes the end from one wall", () => {
    const net = ok(setClosure(cubeCustomNet(), { page: "c2_2", edge: 0 }, "tuck"));
    expect(net.pages.c2_1).toEqual(cubeCustomNet().pages.c2_1);
    expect(kinds(net)).toEqual(["c1_2:0 dust", "c2_1:0 tuck", "c3_2:0 dust"]);
  });

  it("takes the place of a snap-lock, and the other way round", () => {
    const snap = ok(setClosure(sleeve(), bottom, "snap"));
    const tuck = ok(setClosure(snap, bottom, "tuck"));
    expect(tuck.closures).toHaveLength(1);
    expect(closureAt(tuck, bottom)).toBe("tuck");
    expect(kinds(ok(setClosure(tuck, bottom, "snap")))).toEqual(kinds(snap));
  });

  it("turns on to the next wall, its page and dust flaps with it", () => {
    const net = ok(turnClosure(ok(setClosure(sleeve(), bottom, "tuck")), bottom));
    expect(kinds(net).filter((k) => k.endsWith("dust")).map((k) => k.slice(0, 2)).sort()).toEqual(["w0", "w2"]);
    expect(Object.keys(net.pages)).toHaveLength(5);
  });

  it("hangs from the wall across from the other end's, a second one, whichever wall was asked about", () => {
    for (const [first, page] of [["w0", "w2"], ["w1", "w3"]]) {
      const one = ok(setClosure(sleeve([50, 50, 50, 50]), { page: first, edge: 0 }, "tuck"));
      const both = ok(setClosure(one, bottom, "tuck"));
      expect(both.closures!.map((c) => `${c.page}:${c.edge}`), first).toEqual([`${first}:0`, `${page}:2`]);
    }
  });

  it("goes with its page", () => {
    const net = ok(setClosure(sleeve(), bottom, "tuck"));
    const page = endAt(net, bottom)!.cover!;
    const pages = Object.fromEntries(Object.entries(net.pages).filter(([id]) => id !== page));
    expect(kinds({ ...net, pages })).toEqual([]);
  });
});

it("leaves alone what is no box's end", () => {
  expect(endAt(sleeve([80, 50, 80]), bottom)).toBeNull();
  expect(typeof setClosure(sleeve([80, 50, 80]), bottom, "snap")).toBe("string");
});

describe("a tuck flap with a notch to pull it out by", () => {
  const thumbs = (net: CustomNet) => customToTemplate(net).profiles?.map((p) => `${p.face}:${p.edge} ${p.profile}`) ?? [];

  it("closes as a tuck flap does, a thumb notch in the wall its tongue goes in behind", () => {
    const [plain, notched] = (["tuck", "tuck-notch"] as const).map((kind) => ok(setClosure(sleeve(), bottom, kind)));
    expect(kinds(notched).map((k) => k.split(" ")[1])).toEqual(kinds(plain).map((k) => k.split(" ")[1]));
    // Its page hangs on w0; the tongue goes in at w2, across from it.
    expect(thumbs(plain)).toEqual([]);
    expect(thumbs(notched)).toEqual(["w2:2 thumb"]);
    expect(closureAt(notched, bottom)).toBe("tuck-notch");
  });

  it("goes on in place of a plain tuck flap, the page staying, and moves on with it as it is turned", () => {
    const plain = ok(setClosure(sleeve(), bottom, "tuck"));
    const net = ok(setClosure(plain, bottom, "tuck-notch"));
    expect(net.pages).toEqual(plain.pages);
    expect(net.closures).toHaveLength(1);
    expect(thumbs(ok(turnClosure(net, bottom)))).toEqual(["w3:2 thumb"]);
  });
});

describe("a mailer's lid", () => {
  const lid = (net: CustomNet, at = { page: "c2_2", edge: 0 }) => ok(setClosure(net, at, "mailer"));

  it("leaves every page where it hangs on the flat net, only adding a tongue and two ears to the lid there is", () => {
    const cube = cubeCustomNet();
    const net = lid(cube);
    expect([net.root, net.points, net.pages]).toEqual([cube.root, cube.points, cube.pages]);
    expect(net.objects ?? []).toEqual([]);
    expect(closureAt(net, { page: "c2_2", edge: 0 })).toBe("mailer");
    const flaps = customToTemplate(net).tabs.filter((t) => t.kind);
    expect(flaps.map((t) => t.kind).sort()).toEqual(["dust", "dust", "tuck"]);
    expect(flaps.every((t) => t.face === flaps[0].face && !cube.pages[t.face].corners.every((k) => cube.pages.c2_2.corners.includes(k)))).toBe(true);
  });

  it("gets a page of its own on an open end, the walls staying as they are", () => {
    const net = lid(sleeve(), { page: "w1", edge: 0 });
    expect(Object.keys(net.pages)).toHaveLength(5);
    for (const [id, page] of Object.entries(sleeve().pages)) expect(net.pages[id]).toEqual(page);
    stay(sleeve(), net, ["w0", "w1", "w2", "w3"]);
    expect(net.closures).toEqual([{ kind: "mailer", page: "w1", edge: 0 }]);
  });

  it("turns, gives way to a tuck flap, and comes off with its page", () => {
    const at = { page: "w0", edge: 0 };
    const net = lid(sleeve(), at);
    expect(ok(turnClosure(net, at)).closures![0].page).not.toBe("w0");
    expect(closureAt(ok(setClosure(net, at, "tuck")), at)).toBe("tuck");
    expect(Object.keys(ok(setClosure(net, at, null)).pages)).toHaveLength(4);
  });

  it("takes the place of a lid with a page hanging on it", () => {
    const net = ok(setClosure(sleeve(), { page: "w0", edge: 0 }, "tuck"));
    const top = Object.keys(net.pages).at(-1)!;
    const [a, b] = [net.pages[top].corners.find((k) => !net.pages.w0.corners.includes(k))!, net.pages[top].corners.findLast((k) => !net.pages.w0.corners.includes(k))!];
    const up = (k: string): [number, number] => [net.points[k][0], net.points[k][1] - 15];
    const i = net.pages[top].corners.indexOf(a);
    const [from, to] = net.pages[top].corners[(i + 1) % 4] === b ? [a, b] : [b, a];
    const more: CustomNet = { ...net, closures: [], points: { ...net.points, x0: up(from), x1: up(to) }, pages: { ...net.pages, rim: { corners: [to, from, "x0", "x1"], fold: 90 } } };
    const made = lid(more, { page: "w0", edge: 0 });
    expect(made.pages.rim).toBeUndefined();
    expect(Object.keys(made.pages)).toHaveLength(5);
  });
});

describe("a gable", () => {
  const partsOf = (net: CustomNet) => {
    const c = net.closures!.find((x) => x.kind === "gable")!;
    return gablePages(customToTemplate(net), c.page, c.edge)!;
  };
  /** It closes the end and stands up from it: the roofs meet over its middle, the handles out beyond, away from the box. */
  const closes = (net: CustomNet, walls: string[]) => {
    const { roofs, handles, sides } = partsOf(net);
    const [a, b] = roofs.map((id) => where(net, id));
    const near = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.05;
    const ridge = a.filter((p) => b.some((q) => near(p, q)));
    expect(ridge).toHaveLength(2);
    const box = walls.flatMap((id) => where(net, id));
    const middle = [0, 1, 2].map((k) => box.reduce((s, p) => s + p[k], 0) / box.length);
    const out = [0, 1, 2].map((k) => (ridge[0][k] + ridge[1][k]) / 2 - middle[k]);
    const far = (p: Vec3) => p.reduce((s, v, k) => s + (v - middle[k]) * out[k], 0) / Math.hypot(...out);
    const rim = far(ridge[0]);
    for (const id of roofs) for (const p of where(net, id)) expect(far(p), id).toBeCloseTo(rim, 1);
    for (const id of [...handles, ...sides]) expect(Math.max(...where(net, id).map(far)), id).toBeGreaterThan(rim + 3);
    expect(overlaps(net)).toBe(false);
  };
  const at = { page: "w0", edge: 0 };

  it("on a cube takes the place of the lid alone, every other page staying where it hangs", () => {
    const cube = cubeCustomNet();
    const net = ok(setClosure(cube, { page: "c2_2", edge: 0 }, "gable"));
    for (const [id, page] of Object.entries(cube.pages)) if (id !== "c2_1") expect(net.pages[id], id).toEqual(page);
    expect(net.pages.c2_1).toBeUndefined();
    expect(net.objects ?? []).toEqual([]);
    expect(Object.keys(net.pages)).toHaveLength(11);
    stay(cube, net, ["c2_2", "c2_3", "c2_4", "c1_2", "c3_2"]);
    closes(net, ["c2_2", "c2_3", "c2_4", "c1_2", "c3_2"]);
    expect(closureAt(net, { page: "c2_2", edge: 0 })).toBe("gable");
    expect(customToTemplate(net).windows).toHaveLength(2);
  });

  it("goes on four walls alone at either end, whichever wall is asked and whichever way they fold, its roofs on the long ones", () => {
    for (const edge of [0, 2])
      for (const page of ["w0", "w1", "w2", "w3"])
        for (const fold of [90, -90]) {
          const was = sleeve(undefined, fold);
          const net = ok(setClosure(was, { page, edge }, "gable"));
          for (const [id, p] of Object.entries(was.pages)) expect(net.pages[id]).toEqual(p);
          expect(["w0", "w2"]).toContain(net.closures![0].page);
          closes(net, ["w0", "w1", "w2", "w3"]);
        }
  });

  it("keeps what closes the other end", () => {
    for (const kind of ["snap", "tuck"] as const) {
      const net = ok(setClosure(ok(setClosure(sleeve(), bottom, kind)), at, "gable"));
      expect(closureAt(net, bottom)).toBe(kind);
      expect(closureAt(net, at)).toBe("gable");
    }
  });

  it("gives way whole to another closure, to one of its own kind and to nothing", () => {
    const net = ok(setClosure(sleeve(), at, "gable"));
    expect(Object.keys(ok(setClosure(net, at, null)).pages)).toEqual(["w0", "w1", "w2", "w3"]);
    for (const kind of ["tuck", "mailer", "snap"] as const) {
      const next = ok(setClosure(net, at, kind));
      expect(closureAt(next, at)).toBe(kind);
      expect(Object.keys(next.pages)).toHaveLength(kind === "snap" ? 4 : 5);
      expect(next.holes ?? []).toEqual([]);
    }
    expect(Object.keys(ok(setClosure(net, at, "gable")).pages)).toHaveLength(10);
  });

  it("turns only where the box is square", () => {
    const long = ok(setClosure(sleeve(), at, "gable"));
    expect(turnsClosure(long, at)).toBe(false);
    const square = ok(setClosure(sleeve([50, 50, 50, 50]), at, "gable"));
    expect(turnsClosure(square, at)).toBe(true);
    const turned = ok(turnClosure(square, at));
    expect(turned.closures![0].page).toBe("w1");
    closes(turned, ["w0", "w1", "w2", "w3"]);
  });

  it("is only pages again once a handle is gone, and needs four walls", () => {
    const net = ok(setClosure(sleeve(), at, "gable"));
    const { [partsOf(net).handles[0]]: gone, ...pages } = net.pages;
    expect(gone).toBeDefined();
    expect(settleClosures({ ...net, pages }).closures).toEqual([]);
    expect(typeof setClosure(emptyCustomNet(), { page: "c2_2", edge: 0 }, "gable")).toBe("string");
  });
});
