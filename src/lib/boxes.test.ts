import { describe, expect, it } from "vitest";
import { boxOf } from "./boxes";
import { sleeve } from "./testNets";
import { cubeCustomNet, customToTemplate, emptyCustomNet, getTemplate, type CustomNet } from "./templates";

describe("recognising four walls in a ring", () => {
  it("finds the walls of an open sleeve and its two ends, each as long and wide as the opening", () => {
    const box = boxOf(customToTemplate(sleeve()), "w2")!;
    expect([...box.walls].sort()).toEqual(["w0", "w1", "w2", "w3"]);
    expect(box.ends).toHaveLength(2);
    for (const end of box.ends) {
      expect(end.cover).toBeNull();
      expect(end.edges.map((e) => Math.round(Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]))).sort()).toEqual([50, 50, 80, 80]);
    }
    // One end along the walls' top edges (edge 0), one along their bottom edges (edge 2).
    expect(box.ends.map((end) => [...new Set(end.edges.map((e) => e.edge))]).sort()).toEqual([[0], [2]]);
  });

  it("finds a cube's top and bottom, though pages close them, whichever page is asked about", () => {
    const cube = cubeCustomNet();
    for (const id of Object.keys(cube.pages)) {
      const box = boxOf(customToTemplate(cube), id)!;
      expect([...box.walls].sort(), id).toEqual(["c1_2", "c2_2", "c2_4", "c3_2"]);
      expect(box.ends.map((e) => e.cover).sort(), id).toEqual(["c2_1", "c2_3"]);
    }
  });

  it("finds none where the shape does not fit: too few pages, a side leaning, an opening that does not close, a slanted wall", () => {
    const none = (net: CustomNet) => expect(boxOf(customToTemplate(net), net.root)).toBeNull();
    none(emptyCustomNet());
    none(sleeve([80, 50, 80]));
    none(sleeve(undefined, 80));
    none(sleeve([80, 50, 70, 50]));
    const slanted = sleeve();
    none({ ...slanted, points: { ...slanted.points, b0: [0, 70] } });
    // Three walls round a triangle, five round a pentagon.
    none(sleeve([60, 60, 60], 120));
    none(sleeve([40, 40, 40, 40, 40], 72));
  });
});

describe("openings that are no whole box", () => {
  const ends = (slug: string, page: string) => boxOf(getTemplate(slug)!, page)?.ends.map((e) => e.edges.map((x) => x.face).sort().join());

  it("count where four walls stand square round them, however they slant further on", () => {
    expect(ends("ticket-dispenser", "front")).toEqual(["back,front,left,right"]);
    expect(ends("atm", "front")!.sort()).toEqual(["back,front,left,right", "back,left,right,sign"]);
  });

  it("are none where the walls lean", () => {
    expect(boxOf(getTemplate("pyramid")!, "base")).toBeNull();
    expect(boxOf(getTemplate("cake-slice")!, "base")).toBeNull();
  });
});
