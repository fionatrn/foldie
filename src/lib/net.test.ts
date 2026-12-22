import { describe, expect, it } from "vitest";
import { artFrame, autoTabs, classifyEdges, meetingFolds, samePlane, seamEdges, tabPolygon, tabSides, type Vec2 } from "./net";
import { addPageOn, cubeCustomNet, customToTemplate, emptyCustomNet, fillHole, fullRound, growPage, insertCorner, readCustomNet, removeCorner, removePages, roundCorner } from "./templates";

describe("tabSides", () => {
  it("outlines a glue tab without its base, so the fold line there is drawn only once", () => {
    const face = { id: "f", name: "Page", points: [[0, 0], [10, 0], [10, 10], [0, 10]] as Vec2[] };
    const tab = tabPolygon(face, [0, 0], [10, 0]);
    const sides = tabSides(tab);

    expect(sides).toHaveLength(tab.length);
    expect(sides[0]).toEqual([10, 0]);
    expect(sides.at(-1)).toEqual([0, 0]);
  });
});

describe("autoTabs", () => {
  it("glues a cube net shut with one tab for each of its seven open seams", () => {
    const cube = customToTemplate(cubeCustomNet());
    expect(cube.tabs).toHaveLength(7);
    // Never two tabs on one seam, and only on cut edges.
    const cut = new Set(classifyEdges({ ...cube, tabs: [] }).filter((e) => e.kind === "cut").map((e) => `${e.face}:${e.edge}`));
    for (const t of cube.tabs) expect(cut.has(`${t.face}:${t.edge}`)).toBe(true);
  });

  it("leaves edges that meet nothing open: a cube without its lid gets four tabs", () => {
    expect(customToTemplate(removePages(cubeCustomNet(), ["c2_1"])).tabs).toHaveLength(4);
  });

  it("gives a single flat page no tabs", () => {
    expect(autoTabs(customToTemplate(emptyCustomNet()))).toEqual([]);
  });
});

describe("custom nets", () => {
  it("grows a square page on an open edge, sharing the edge's corners", () => {
    const net = emptyCustomNet();
    const added = addPageOn(net, net.root, 1)!;
    const page = added.net.pages[added.id];
    expect(page.corners).toHaveLength(4);
    expect(page.corners).toContain(net.pages[net.root].corners[1]);
    expect(page.corners).toContain(net.pages[net.root].corners[2]);
    const t = customToTemplate(added.net);
    expect(classifyEdges(t).filter((e) => e.kind === "fold")).toHaveLength(1);
  });

  it("grows a triangle page on an open edge, standing as tall as an equilateral one", () => {
    const net = emptyCustomNet();
    const added = addPageOn(net, net.root, 1, "triangle")!;
    const page = added.net.pages[added.id];
    expect(page.corners).toHaveLength(3);
    const [a, b] = net.pages[net.root].corners.slice(1, 3).map((k) => net.points[k]);
    const apex = added.net.points[page.corners[2]];
    const side = Math.hypot(b[0] - a[0], b[1] - a[1]);
    expect(Math.hypot(apex[0] - a[0], apex[1] - a[1])).toBeCloseTo(side, 1);
    expect(classifyEdges(customToTemplate(added.net)).filter((e) => e.kind === "fold")).toHaveLength(1);
  });

  it("finds the fold where a page's edge meets another page's edge", () => {
    // A cube with one side laid flat: folded up a right angle, it meets both sides beside it.
    const cube = cubeCustomNet();
    cube.pages.c1_2 = { ...cube.pages.c1_2, fold: 0 };
    expect(meetingFolds(customToTemplate(cube), "c1_2")).toContain(90);

    // A square pyramid of equilateral triangles: with three sides up, the last meets them at 180° − arccos(1/√3).
    let net = emptyCustomNet();
    const sides: string[] = [];
    for (let edge = 0; edge < 4; edge++) {
      const made = addPageOn(net, net.root, edge, "triangle")!;
      net = made.net;
      sides.push(made.id);
    }
    const tilt = 180 - (Math.acos(1 / Math.sqrt(3)) * 180) / Math.PI;
    for (const id of sides.slice(0, 3)) net.pages[id] = { ...net.pages[id], fold: tilt };
    const meets = meetingFolds(customToTemplate(net), sides[3]);
    expect(meets.some((d) => Math.abs(d - tilt) < 0.01)).toBe(true);

    // Folded where it meets, the last side closes the pyramid: a glue tab on each of the four seams.
    net.pages[sides[3]] = { ...net.pages[sides[3]], fold: meets.find((d) => Math.abs(d - tilt) < 0.01)! };
    expect(autoTabs(customToTemplate(net))).toHaveLength(4);
  });

  it("grows the page that closes a hole: the lid of an open box", () => {
    const open = removePages(cubeCustomNet(), ["c2_1"]);
    const filled = Object.entries(open.pages).flatMap(([id, page]) => page.corners.map((_, edge) => fillHole(open, id, edge)).filter((x) => x));
    expect(filled.length).toBeGreaterThan(0);
    for (const made of filled) {
      const lid = made!.net.pages[made!.id];
      expect(lid.corners).toHaveLength(4);
      expect(lid.fold).toBeCloseTo(90, 2);
      // Closed again: glue tabs on all seven seams, as on the whole cube.
      expect(autoTabs(customToTemplate(made!.net))).toHaveLength(7);
    }
  });

  it("grows the triangle that closes an open pyramid", () => {
    let net = emptyCustomNet();
    const sides: string[] = [];
    for (let edge = 0; edge < 4; edge++) {
      const made = addPageOn(net, net.root, edge, "triangle")!;
      net = made.net;
      sides.push(made.id);
    }
    const tilt = 180 - (Math.acos(1 / Math.sqrt(3)) * 180) / Math.PI;
    for (const id of sides) net.pages[id] = { ...net.pages[id], fold: tilt };
    const open = removePages(net, [sides[3]]);
    const made = growPage(open, open.root, 3)!;
    const side = made.net.pages[made.id];
    expect(side.corners).toHaveLength(3);
    expect(side.fold).toBeCloseTo(tilt, 1);
  });

  it("grows the triangle that fills the wedge beside a side opened a little", () => {
    // A side of the box opened to 60°: between it and each side beside it gapes a triangle.
    const box = cubeCustomNet();
    box.pages.c1_2 = { ...box.pages.c1_2, fold: 60 };
    const grown = box.pages.c1_2.corners.map((_, edge) => fillHole(box, "c1_2", edge)).filter((x) => x);
    expect(grown.length).toBeGreaterThan(0);
    for (const made of grown) {
      expect(made!.net.pages[made!.id].corners).toHaveLength(3);
      // It meets both edges: each becomes a seam with a glue tab.
      const seams = seamEdges(customToTemplate(made!.net));
      expect([...seams].filter((k) => k.startsWith(`${made!.id}:`))).toHaveLength(1);
    }
  });

  it("grows the same wedge from the base beside the opened side", () => {
    const box = cubeCustomNet();
    box.pages.c1_2 = { ...box.pages.c1_2, fold: 60 };
    // The base's edge under the opened side: the gap there lies flat in the base's plane.
    const made = fillHole(box, "c2_3", 3)!;
    expect(made.net.pages[made.id].corners).toHaveLength(3);
    expect(made.net.pages[made.id].fold).toBeCloseTo(0, 2);
  });

  it("finds the pages in the base's plane", () => {
    const cube = customToTemplate(cubeCustomNet());
    expect([...samePlane(cube, cube.root)]).toEqual([cube.root]);
    const flat = cubeCustomNet();
    flat.pages.c2_4 = { ...flat.pages.c2_4, fold: 0 };
    const t = customToTemplate(flat);
    expect(samePlane(t, t.root)).toEqual(new Set([t.root, "c2_4"]));
  });

  it("grows a square where an edge borders no hole", () => {
    const net = emptyCustomNet();
    expect(fillHole(net, net.root, 1)).toBeNull();
    const made = growPage(net, net.root, 1)!;
    expect(made.net.pages[made.id].corners).toHaveLength(4);
  });

  it("will not lay a page over another on the flat net", () => {
    const cube = cubeCustomNet();
    // The lid's left edge: a square there would cover the left side.
    expect(addPageOn(cube, "c2_2", 3)).toBeNull();
  });

  it("adds a corner halfway along an edge and takes it away again", () => {
    const net = emptyCustomNet();
    const { net: five, point } = insertCorner(net, net.root, 0);
    expect(five.pages[net.root].corners).toHaveLength(5);
    expect(five.points[point]).toEqual([125, 100]);
    const back = removeCorner(five, point);
    expect(typeof back === "string" ? back : back.pages[net.root].corners).toEqual(net.pages[net.root].corners);
  });

  it("keeps corners where pages meet, and three on every page", () => {
    const cube = cubeCustomNet();
    const shared = cube.pages.c2_2.corners[0];
    expect(removeCorner(cube, shared)).toBe("Pages meet at that corner");
    const one = emptyCustomNet();
    const tri = removeCorner(one, one.pages[one.root].corners[0]);
    expect(typeof tri).toBe("object");
    expect(removeCorner(tri as typeof one, (tri as typeof one).pages[one.root].corners[0])).toBe("A page needs at least three corners");
  });

  it("rounds a free corner, the page cut with that radius", () => {
    const one = emptyCustomNet();
    const [first, second] = one.pages[one.root].corners;
    const net = roundCorner(one, first, 12) as typeof one;
    expect(typeof net).toBe("object");
    expect(customToTemplate(net).faces[0].round).toEqual([12, 0, 0, 0]);
    // A page with no rounded corner carries no radii.
    expect(customToTemplate(one).faces[0].round).toBeUndefined();
    expect(fullRound(one, second)).toBeCloseTo(50);
  });

  it("rounds a corner from sharp up to full and no further; back to nothing, it is sharp again", () => {
    const one = emptyCustomNet();
    const corner = one.pages[one.root].corners[0];
    const big = roundCorner(one, corner, 80) as typeof one;
    expect(customToTemplate(big).faces[0].round![0]).toBeCloseTo(50);
    const sharp = roundCorner(big, corner, 0.2) as typeof one;
    expect(customToTemplate(sharp).faces[0].round).toBeUndefined();
    expect(sharp.rounds?.[corner]).toBeUndefined();
  });

  it("rounds only corners no other page meets, not where pages fold or glue together", () => {
    const cube = cubeCustomNet();
    const shared = cube.pages.c2_2.corners[0];
    expect(fullRound(cube, shared)).toBe(0);
    expect(roundCorner(cube, shared, 10)).toBe("Pages meet at that corner");
    // The top page's outer corner is on it alone, but its edges are glued to the sides once folded.
    const glued = cube.pages.c2_1.corners[0];
    expect(fullRound(cube, glued)).toBe(0);
    expect(roundCorner(cube, glued, 10)).toBe("Pages meet at that corner");
  });

  it("lets a corner's radius go with the corner", () => {
    const one = emptyCustomNet();
    const corner = one.pages[one.root].corners[0];
    const rounded = roundCorner(one, corner, 10) as typeof one;
    const gone = removeCorner(rounded, corner) as typeof one;
    expect(gone.rounds?.[corner]).toBeUndefined();
  });

  it("reads a net kept in the grid form, each cell keeping its id", () => {
    const old = { name: "Old", size: 40, root: "c0_0", tabs: [], cells: { c0_0: { col: 0, row: 0, shape: "square", dir: 0, fold: 90 }, c1_0: { col: 1, row: 0, shape: "triangle", dir: 1, fold: 120 } } };
    const net = readCustomNet(old)!;
    expect(Object.keys(net.pages)).toEqual(["c0_0", "c1_0"]);
    expect(net.pages.c1_0.corners).toHaveLength(3);
    expect(net.pages.c1_0.fold).toBe(120);
    // The edge they share is one fold.
    expect(classifyEdges(customToTemplate(net)).filter((e) => e.kind === "fold")).toHaveLength(1);
  });
});

describe("template names", () => {
  it("calls a new template, or one kept without a name, My Template", () => {
    expect(emptyCustomNet().name).toBe("My Template");
    expect(readCustomNet({ ...emptyCustomNet(), name: undefined })?.name).toBe("My Template");
  });

  it("calls a template started from a cube My Template too", () => {
    expect(cubeCustomNet().name).toBe("My Template");
  });
});

describe("artFrame", () => {
  it("measures a slanted page along its own sides once turned upright, not by the box around it", () => {
    // A 40 × 20 page, its long side slanting at 30°, art turned 30° to match.
    const u = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    const v = [-u[1], u[0]];
    const at = (s: number, t: number): [number, number] => [100 + u[0] * s + v[0] * t, 50 + u[1] * s + v[1] * t];
    const page = { id: "p", name: "P", upright: 30, points: [at(0, 0), at(40, 0), at(40, 20), at(0, 20)] };
    const frame = artFrame(page);
    expect(frame.w).toBeCloseTo(40);
    expect(frame.h).toBeCloseTo(20);
    const mid = at(20, 10);
    expect(frame.cx).toBeCloseTo(mid[0]);
    expect(frame.cy).toBeCloseTo(mid[1]);
  });
});
