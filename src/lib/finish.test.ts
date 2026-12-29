import { beforeEach, describe, expect, it } from "vitest";
import { CUSTOM_NET_KEY } from "./design";
import { copyTemplate } from "./copyTemplate";
import { editSaved, finishedTemplate, finishFrom, getSaved, innerCuts, keepCustomNet, loadCustomNet, loadNetToEdit, loadSaved, savedSlug, savedToTemplate, slotsOf } from "./finish";
import { autoTabs } from "./net";
import { setEdgeLength } from "./lengths";
import type { NetTemplate, Tab, Vec2 } from "./net";
import { cubeCustomNet, customToTemplate, getTemplate, removePages, type CustomNet } from "./templates";
import type { InnerLine } from "./lines";
import type { Window } from "./windows";

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** A base with a wall standing on its right, and a long page on its left leant over so far it goes through the wall. */
const through = (lean: number): NetTemplate => ({
  slug: "t",
  name: "t",
  blurb: "",
  root: "base",
  tabs: [],
  faces: [
    { id: "base", name: "Base", points: rect(0, 0, 50, 50) },
    { id: "lean", name: "Lean", points: rect(-80, 0, 80, 50), fold: lean },
    { id: "wall", name: "Wall", points: rect(50, 0, 50, 50), fold: 90 },
  ],
});

describe("innerCuts", () => {
  it("finds none where pages only meet along their edges, as on a cube", () => {
    expect(innerCuts(customToTemplate(cubeCustomNet()))).toEqual([]);
  });

  it("finds where a page goes through another, as far as it goes in, on both pages", () => {
    const cuts = innerCuts(through(150));
    expect(cuts).toHaveLength(1);
    const [cut] = cuts;
    expect(cut.faces.sort()).toEqual(["lean", "wall"]);
    // On the wall, 50 / tan 60° up from the fold; on the leaning page, 50 / cos 30° out from its fold.
    for (const p of cut.on.wall) expect(p[0]).toBeCloseTo(50 + 50 / Math.tan(Math.PI / 3), 3);
    for (const p of cut.on.lean) expect(p[0]).toBeCloseTo(-50 / Math.cos(Math.PI / 6), 3);
    const len = Math.hypot(cut.on.wall[1][0] - cut.on.wall[0][0], cut.on.wall[1][1] - cut.on.wall[0][1]);
    expect(len).toBeCloseTo(50, 3);
  });

  it("finds none where the leaning page stops short of the wall", () => {
    expect(innerCuts(through(100))).toEqual([]);
  });

  it("puts the cut on the page the user chose, or leaves it out", () => {
    const cuts = innerCuts(through(150));
    const key = cuts[0].key;
    expect(slotsOf(cuts, {}).map((s) => s.face)).toEqual([cuts[0].side]);
    expect(slotsOf(cuts, { [key]: "lean" }).map((s) => s.face)).toEqual(["lean"]);
    expect(slotsOf(cuts, { [key]: null })).toEqual([]);
  });
});

describe("finishedTemplate", () => {
  it("keeps the tabs chosen, not the ones worked out", () => {
    const net = cubeCustomNet();
    const auto = customToTemplate(net).tabs;
    expect(finishedTemplate(net, { tabs: auto.slice(1), sides: {} }).tabs).toHaveLength(auto.length - 1);
  });
});

describe("keepCustomNet", () => {
  beforeEach(() => localStorage.clear());

  it("keeps a new net among the user's templates with tabs worked out, and opens it in the editor as kept", () => {
    const net = cubeCustomNet();
    const kept = keepCustomNet(net)!;
    expect(kept.id).toBeTruthy();
    expect(getSaved(kept.id!)!.tabs).toEqual(autoTabs(customToTemplate(net)));
    expect(loadCustomNet()?.id).toBe(kept.id);
    expect(JSON.parse(localStorage.getItem(CUSTOM_NET_KEY)!).id).toBe(kept.id);
  });

  it("keeps a net in its own place, with the tabs it was saved with while its shape stays the same", () => {
    const kept = keepCustomNet(cubeCustomNet(), { tabs: [], sides: {} })!;
    keepCustomNet({ ...kept, name: "Box" });
    expect(loadSaved()).toHaveLength(1);
    expect(getSaved(kept.id!)).toMatchObject({ tabs: [], net: { name: "Box" } });
  });
});

describe("windows kept with a template", () => {
  beforeEach(() => localStorage.clear());
  const heart = (face: string): Window => ({ id: "w1", face, shape: "heart", x: 125, y: 125, w: 20, h: 20, rotate: 0 });

  it("are saved with it and cut in the template it is designed and printed from", () => {
    const net = cubeCustomNet();
    const kept = keepCustomNet(net, { tabs: [], sides: {}, windows: [heart("c2_2")] })!;
    expect(savedToTemplate(getSaved(kept.id!)!).windows).toEqual([heart("c2_2")]);
  });

  it("come back when the template is finished again", () => {
    const kept = keepCustomNet(cubeCustomNet(), { tabs: [], sides: {}, windows: [heart("c2_2")] })!;
    expect(finishFrom(kept).windows).toEqual([heart("c2_2")]);
  });

  it("go with their page when it is taken out of the net, the others stay", () => {
    const kept = keepCustomNet(cubeCustomNet(), { tabs: [], sides: {}, windows: [heart("c2_2"), { ...heart("c2_1"), id: "w2", y: 75 }] })!;
    expect(finishFrom(removePages(kept, ["c2_1"])).windows).toEqual([heart("c2_2")]);
  });

  it("are none on a template saved before there were windows", () => {
    const kept = keepCustomNet(cubeCustomNet(), { tabs: [], sides: {} })!;
    expect(savedToTemplate(getSaved(kept.id!)!).windows).toEqual([]);
  });
});

describe("lines kept with a template", () => {
  beforeEach(() => localStorage.clear());
  const slit = (face: string, id = "l1"): InnerLine => ({ id, face, kind: "slit", a: [110, 125], b: [140, 125] });

  it("are saved with it and drawn in the template it is designed and printed from", () => {
    const kept = keepCustomNet(cubeCustomNet(), { tabs: [], sides: {}, lines: [slit("c2_2")] })!;
    expect(savedToTemplate(getSaved(kept.id!)!).lines).toEqual([slit("c2_2")]);
  });

  it("go with their page when it is taken out of the net, the others stay", () => {
    const kept = keepCustomNet(cubeCustomNet(), { tabs: [], sides: {}, lines: [slit("c2_2"), slit("c2_1", "l2")] })!;
    expect(finishFrom(removePages(kept, ["c2_1"])).lines).toEqual([slit("c2_2")]);
  });

  it("leave out creases kept from before, which are folds between pages now", () => {
    const crease = { ...slit("c2_2", "l2"), kind: "crease" } as unknown as InnerLine;
    const kept = keepCustomNet(cubeCustomNet(), { tabs: [], sides: {}, lines: [slit("c2_2"), crease] })!;
    expect(savedToTemplate(getSaved(kept.id!)!).lines).toEqual([slit("c2_2")]);
  });

  it("are none on a template saved before there were lines", () => {
    const kept = keepCustomNet(cubeCustomNet(), { tabs: [], sides: {} })!;
    expect(savedToTemplate(getSaved(kept.id!)!).lines).toEqual([]);
  });
});

describe("edge shapes kept with a template", () => {
  beforeEach(() => localStorage.clear());
  const thumb = { face: "c2_4", edge: 2, profile: "thumb" as const };

  it("are saved with it and cut in the template it is designed and printed from", () => {
    const kept = keepCustomNet(cubeCustomNet(), { tabs: [], sides: {}, profiles: [thumb] })!;
    expect(savedToTemplate(getSaved(kept.id!)!).profiles).toEqual([thumb]);
    expect(finishFrom(kept).profiles).toEqual([thumb]);
  });

  it("are dropped when the net's shape changes, as its tabs are: the edges are numbered afresh", () => {
    const kept = keepCustomNet(cubeCustomNet(), { tabs: [], sides: {}, profiles: [thumb] })!;
    expect(finishFrom(removePages(kept, ["c2_1"])).profiles).toEqual([]);
  });
});

describe("lock tabs in a finished template", () => {
  /** A base with a front wall and an inner wall folded back down it: the inner wall's free edge is its edge 2. */
  const tray: CustomNet = {
    name: "Tray",
    root: "base",
    points: { a: [0, 0], b: [50, 0], c: [50, 50], d: [0, 50], e: [50, 80], f: [0, 80], g: [50, 110], h: [0, 110] },
    pages: {
      base: { corners: ["a", "b", "c", "d"], fold: 0 },
      front: { corners: ["d", "c", "e", "f"], fold: 90 },
      inner: { corners: ["f", "e", "g", "h"], fold: 180 },
    },
  };

  it("get their slots cut where they come to rest", () => {
    const t = finishedTemplate(tray, { tabs: [{ face: "inner", edge: 2, kind: "lock" }], sides: {} });
    expect(t.locks).toHaveLength(2);
    expect(t.locks![0].face).toBe("base");
  });

  it("have none where there is no lock tab", () => {
    expect(finishedTemplate(tray, { tabs: [], sides: {} }).locks).toEqual([]);
  });
});

describe("flaps picked at Finish template, back in the editor", () => {
  beforeEach(() => localStorage.clear());
  /** A tray with a lid, its side walls made double and its front and back given dust flaps at Finish, as Fiona's own box is. */
  const made = () => {
    const mailer = getTemplate("mailer-box")!;
    const net: CustomNet = { ...copyTemplate(mailer), flaps: undefined };
    expect(customToTemplate(net).tabs.some((t) => t.kind === "wall")).toBe(false);
    return keepCustomNet(net, { ...finishFrom(net), tabs: mailer.tabs, sides: { kept: null } })!;
  };
  const kinds = (tabs: Tab[]) => tabs.map((t) => `${t.face}:${t.edge} ${t.kind ?? "glue"}`).sort();

  it("show there: the net opens with the double walls and dust flaps it was finished with", () => {
    const kept = made();
    editSaved(savedSlug(kept.id!));
    expect(kinds(customToTemplate(loadNetToEdit()!).tabs)).toEqual(kinds(getTemplate("mailer-box")!.tabs));
  });

  it("stay as they are when it is finished again unchanged, with everything else picked there", () => {
    const kept = made();
    const again = finishFrom(loadNetToEdit()!);
    expect(again.tabs).toEqual(getSaved(kept.id!)!.tabs);
    expect(again.sides).toEqual({ kept: null });
    const twice = keepCustomNet(loadNetToEdit()!)!;
    expect(finishFrom(twice).tabs).toEqual(again.tabs);
    expect(finishFrom(loadNetToEdit()!).sides).toEqual({ kept: null });
  });

  it("stay on when the net is changed in the editor", () => {
    made();
    const longer = setEdgeLength(loadNetToEdit()!, "lid", 1, 50) as CustomNet;
    const { tabs } = finishFrom(longer);
    expect(tabs.filter((t) => t.kind === "wall").map((t) => t.face).sort()).toEqual(["left", "right"]);
  });

  it("stay away once they are taken off in the editor, also when it is opened again before it is finished", () => {
    made();
    const bare: CustomNet = { ...loadNetToEdit()!, flaps: undefined };
    localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(bare));
    expect(finishFrom(bare).tabs.some((t) => t.kind === "wall")).toBe(false);
    expect(customToTemplate(loadNetToEdit()!).tabs.some((t) => t.kind === "wall")).toBe(false);
  });

  it("leave a net alone whose flaps were left as offered", () => {
    const net = keepCustomNet(cubeCustomNet())!;
    expect(loadNetToEdit()).toEqual(net);
  });
});
