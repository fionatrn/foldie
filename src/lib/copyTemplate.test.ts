import { beforeEach, describe, expect, it } from "vitest";
import { copyTemplate } from "./copyTemplate";
import { CUSTOM_NET_KEY } from "./design";
import { closureAt, setClosure } from "./closures";
import { designsOn } from "./designs";
import { changeTemplate, finishedTemplate, finishFrom, getSaved, keepCustomNet, loadCustomNet, savedToTemplate } from "./finish";
import { setEdgeLength } from "./lengths";
import { apply, artFrame, bounds, foldedSize, foldTransforms, type NetTemplate, type Tab, type Vec2 } from "./net";
import { inView, movePiece, netPieces, placed } from "./pieces";
import { shiftPiece } from "./objects";
import { customToTemplate, getTemplate, TEMPLATES, type CustomNet } from "./templates";

/** The net as it comes out of the editor, untouched and finished as offered. */
const finished = (net: CustomNet) => finishedTemplate(net, finishFrom(net));

/** Where every corner is on the folded shape as it is shown, by page. */
const folded = (t: NetTemplate) => {
  const seen = inView(t, 1);
  const at = foldTransforms(seen, 1);
  return Object.fromEntries(seen.faces.map((f) => [f.id, f.points.map((p) => apply(at.get(f.id)!, [p[0], p[1], 0]))]));
};
/** How far (mm) the farthest corner of `a` is from where `b` has it. */
const apart = (a: ReturnType<typeof folded>, b: ReturnType<typeof folded>) =>
  Math.max(...Object.entries(a).flatMap(([id, ps]) => ps.map((p, i) => Math.hypot(...p.map((v, k) => v - b[id][i][k])))));

const flapList = (tabs: Tab[]) => tabs.map((t) => JSON.stringify(Object.entries({ ...t, kind: t.kind ?? "glue" }).filter(([, v]) => v !== undefined).sort())).sort();
const byId = <T extends { id: string }>(list: T[] = []) => [...list].sort((a, b) => a.id.localeCompare(b.id));

describe("a built-in template as a net of the user's own", () => {
  beforeEach(() => localStorage.clear());

  it.each(TEMPLATES.map((t) => [t.name, t] as const))("%s is cut and folded just as before", (_, t) => {
    const copy = finished(copyTemplate(t));
    expect(copy.faces.map((f) => f.id)).toEqual(t.faces.map((f) => f.id));
    expect(Object.keys(folded(copy)).sort()).toEqual(Object.keys(folded(t)).sort());
    expect(apart(folded(t), folded(copy))).toBeLessThan(0.05);
    expect(flapList(copy.tabs)).toEqual(flapList(t.tabs));
    expect(byId(copy.windows)).toEqual(byId(t.windows));
    expect(byId(copy.lines)).toEqual(byId(t.lines));
    expect(copy.slots ?? []).toEqual(t.slots ?? []);
    expect(copy.profiles ?? []).toEqual(t.profiles ?? []);
    expect(netPieces(copy).map((p) => p.faces)).toEqual(netPieces(t).map((p) => p.faces));
    // Its rounded corners, its size, and the side it is looked at from.
    expect(copy.faces.map((f) => f.round)).toEqual(t.faces.map((f) => f.round));
    expect(foldedSize(inView(copy, 1)).map((v) => v.toFixed(1))).toEqual(foldedSize(inView(t, 1)).map((v) => v.toFixed(1)));
    expect([copy.yaw, copy.pitch, copy.trueSize]).toEqual([t.yaw, t.pitch, t.trueSize]);
    // What is drawn on a page stands the same way up.
    expect(copy.faces.map((f) => artFrame(f).rot)).toEqual(t.faces.map((f) => artFrame(f).rot));
  });

  it("is called the user's, in a name that fits", () => {
    expect(copyTemplate(getTemplate("tea-box")!).name).toBe("My Classic box");
    for (const t of TEMPLATES) expect(copyTemplate(t).name.length).toBeLessThanOrEqual(24);
  });

  it("opens in the editor as a new template, blank, that is kept beside the others", () => {
    changeTemplate("cube");
    const open = loadCustomNet()!;
    expect(open.id).toBeUndefined();
    const first = keepCustomNet(open)!;
    changeTemplate("cube");
    const second = keepCustomNet(loadCustomNet()!)!;
    expect(second.id).not.toBe(first.id);
    expect(designsOn(`my-${first.id}`)).toEqual([]);
  });

  it("leaves the editor as it is for a template there is none of", () => {
    localStorage.setItem(CUSTOM_NET_KEY, "kept");
    changeTemplate("nothing");
    expect(localStorage.getItem(CUSTOM_NET_KEY)).toBe("kept");
  });

  it("keeps what was changed of its windows and lines when its shape changes later", () => {
    const t = getTemplate("photo-booth")!;
    const net = copyTemplate(getTemplate("heart-box")!);
    const start = finishFrom(net);
    const kept = keepCustomNet(net, { ...start, windows: start.windows.map((w) => ({ ...w, w: 12, h: 12 })) })!;
    const longer = setEdgeLength(kept, "lid", 1, 40) as CustomNet;
    expect(finishFrom(longer).windows.map((w) => [w.shape, w.w])).toEqual([["heart", 12]]);

    const booth = copyTemplate(t);
    const some = finishFrom(booth);
    const without = keepCustomNet(booth, { ...some, lines: [] })!;
    expect(some.lines.length).toBeGreaterThan(0);
    expect(finishFrom(setEdgeLength(without, "front", 2, 80) as CustomNet).lines).toEqual([]);
  });

  it("loses a glue tab once its edge no longer meets another, as any net does", () => {
    const net = copyTemplate(getTemplate("cube")!);
    const onLid = (n: CustomNet) => customToTemplate(n).tabs.filter((t) => t.face === "lid");
    expect(onLid(net)).toHaveLength(2);
    const points = { ...net.points };
    for (const c of net.pages.lid.corners.slice(0, 2)) points[c] = [points[c][0], points[c][1] - 10];
    expect(onLid({ ...net, points })).toEqual([]);
  });
});

describe("a copy's glued-on pieces", () => {
  beforeEach(() => localStorage.clear());
  const at = (t: NetTemplate, id: string, all = foldTransforms(t, 1)) => {
    const f = t.faces.find((x) => x.id === id)!;
    return apply(all.get(id)!, [f.points[0][0], f.points[0][1], 0]);
  };
  const gap = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

  it("hang on in the editor, and come off where they were when dragged", () => {
    const net = copyTemplate(getTemplate("photo-booth")!);
    const was = placed(customToTemplate(net));
    const moved = movePiece(net, "curtain", [30, 0]);
    const now = placed(customToTemplate(moved));
    const [a, b] = [at(customToTemplate(net), "curtain", was), at(customToTemplate(moved), "curtain", now)];
    expect(b[0] - a[0]).toBeCloseTo(30, 3);
    expect(b[1] - a[1]).toBeCloseTo(0, 3);
  });

  it("stay where they are glued when they are laid elsewhere on the flat net", () => {
    for (const [slug, root] of [["photo-booth", "curtain"], ["ticket-dispenser", "tickets-1"], ["atm", "notes"]]) {
      const net = copyTemplate(getTemplate(slug)!);
      const piece = netPieces(customToTemplate(net)).find((p) => p.root === root)!;
      const t = finished(shiftPiece(net, piece, 100));
      expect(apart(folded(getTemplate(slug)!), folded(t)), slug).toBeLessThan(0.05);
      const own = (list: NetTemplate) => list.lines!.filter((l) => l.face === root).map((l) => l.a[0]);
      const before = own(finished(net));
      expect(own(t)).toEqual(before.map((x) => x + 100));
    }
  });

  it("lie beside the shape in the editor where they are strips to tear off, and hang out of it once finished", () => {
    const net = copyTemplate(getTemplate("ticket-dispenser")!);
    const t = customToTemplate(net);
    const where = placed(t);
    const xs = (ids: string[]) => ids.flatMap((id) => t.faces.find((f) => f.id === id)!.points.map((p) => apply(where.get(id)!, [p[0], p[1], 0])[0]));
    const [body, ...strips] = netPieces(t).map((p) => xs(p.faces));
    expect(Math.min(...strips.flat())).toBeGreaterThan(Math.max(...body));
    expect(Math.min(...strips.flat()) - Math.max(...body)).toBeLessThan(40);
    expect(inView(finished(net), 1).faces.map((f) => f.id)).toContain("tickets-1-out-1");
  });

  it("lie loose once their shape no longer bends as it did", () => {
    const net = copyTemplate(getTemplate("ticket-dispenser")!);
    const wide = { ...net, points: { ...net.points } };
    const corner = net.pages["tickets-1"].corners[0];
    wide.points[corner] = [net.points[corner][0] - 3, net.points[corner][1]] as Vec2;
    expect(inView(finished(wide), 1).faces.some((f) => f.id.startsWith("tickets"))).toBe(false);
  });

  it("survive being saved", () => {
    const kept = keepCustomNet(copyTemplate(getTemplate("atm")!))!;
    expect(apart(folded(getTemplate("atm")!), folded(savedToTemplate(getSaved(kept.id!)!)))).toBeLessThan(0.05);
  });

  it("let go of the page they were glued to when it is gone", () => {
    const net = copyTemplate(getTemplate("photo-booth")!);
    const pages = { ...net.pages };
    delete pages.front;
    expect(() => placed(customToTemplate({ ...net, pages }))).not.toThrow();
    const t = customToTemplate({ ...net, pages });
    expect(gap(at(t, "curtain"), [...t.faces.find((f) => f.id === "curtain")!.points[0], 0])).toBeLessThan(0.01);
  });
});

describe("closing a copied machine another way", () => {
  const foot = (slug: string) => {
    const net = copyTemplate(getTemplate(slug)!);
    return { net, at: { page: "back", edge: 2 } };
  };
  const machines = ["atm", "ticket-dispenser"];

  it.each(machines)("the %s has a snap-lock at its foot, that can be taken off and put back", (slug) => {
    const { net, at } = foot(slug);
    expect(closureAt(net, at)).toBe("snap");
    const open = setClosure(net, at, null) as CustomNet;
    expect(customToTemplate(open).tabs.filter((t) => t.kind === "snap")).toEqual([]);
    const again = setClosure(open, at, "snap") as CustomNet;
    expect(flapList(customToTemplate(again).tabs)).toEqual(flapList(getTemplate(slug)!.tabs));
  });

  it.each(machines.flatMap((slug) => (["tuck", "tuck-notch"] as const).map((kind) => [slug, kind] as const)))("the %s closes with a %s instead, its walls staying put", (slug, kind) => {
    const { net, at } = foot(slug);
    const t = getTemplate(slug)!;
    const made = setClosure(net, at, kind);
    expect(typeof made).not.toBe("string");
    const now = customToTemplate(made as CustomNet);
    expect(closureAt(made as CustomNet, at)).toBe(kind);
    expect(now.tabs.filter((x) => x.kind === "snap")).toEqual([]);
    const cover = now.faces.filter((f) => !t.faces.some((o) => o.id === f.id));
    expect(cover).toHaveLength(1);
    const [was, is] = [foldTransforms(customToTemplate(net), 1), foldTransforms(now, 1)];
    const body = ["top", "panel", "front", "right", "back", "left"].map((id) => t.faces.find((f) => f.id === id)!);
    for (const f of body) for (const p of f.points) expect(Math.hypot(...apply(was.get(f.id)!, [p[0], p[1], 0]).map((v, i) => v - apply(is.get(f.id)!, [p[0], p[1], 0])[i])), f.id).toBeLessThan(0.05);
    // The new page lies across the foot, as wide and deep as the machine.
    const { w, h } = bounds(cover[0].points);
    const wide = bounds(t.faces.find((f) => f.id === "back")!.points).w;
    const deep = bounds(t.faces.find((f) => f.id === "left")!.points).w;
    expect([w, h].map(Math.round).sort()).toEqual([wide, deep].map(Math.round).sort());
  });

  it("knows the photo booth's snap-lock as such, to swap or take off", () => {
    const net = copyTemplate(getTemplate("photo-booth")!);
    expect(closureAt(net, { page: "back", edge: 2 })).toBe("snap");
  });

  it("knows a tea box's lid with its tuck flap as such, to turn or swap it", () => {
    const net = copyTemplate(getTemplate("tea-box")!);
    expect(closureAt(net, { page: "back", edge: 0 })).toBe("tuck");
  });
});

describe("a copy of the milk carton", () => {
  it("keeps its gable's corners under the roofs, not drawn through them", () => {
    const layers = (t: { faces: { id: string; layer?: number }[] }) => t.faces.map((f) => [f.id, f.layer ?? 0]);
    const milk = getTemplate("milk-carton")!;
    expect(layers(customToTemplate(copyTemplate(milk)))).toEqual(layers(milk));
  });
});
