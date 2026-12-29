import { beforeEach, describe, expect, it } from "vitest";
import {
  defaultName,
  deleteDesign,
  deleteDesignsOn,
  designKey,
  designsOn,
  DESIGNS_KEY,
  duplicateDesign,
  getDesignInfo,
  loadDesignPages,
  loadDesigns,
  loadPicks,
  loadTurns,
  loadPrint,
  renameDesign,
  storeDesign,
  storePicks,
  storeTurns,
  storePrint,
} from "./designs";
import { SAVED_KEY } from "./finish";
import { cubeCustomNet, getTemplate } from "./templates";

const cube = getTemplate("cube")!;
const page = (text: string) => ({ front: { fill: "#FFFFFF", pattern: "none" as const, elements: [], text } });

describe("designs", () => {
  beforeEach(() => localStorage.clear());

  it("keeps whether a design prints without its creases", () => {
    storePrint("a", { paper: "a4", scale: 1, noCreases: true });
    expect(loadPrint("a")).toEqual({ paper: "a4", scale: 1, noCreases: true });
    storePrint("a", { paper: "a4", scale: 1 });
    expect(loadPrint("a")?.noCreases).toBeFalsy();
  });

  it("keeps the colours picked for a design's patterns, and drops or copies them with it", () => {
    storeDesign("a", "cube", {}, "A");
    storePicks("a", { zebra: { fill: "#CFD9E4", inks: ["#3A3836"] } });
    storeTurns("a", { lid: 90 });
    const copy = duplicateDesign("a")!;
    deleteDesign("a");
    expect(loadPicks("a")).toEqual({});
    expect(loadTurns("a")).toEqual({});
    expect(loadTurns(copy)).toEqual({ lid: 90 });
    localStorage.setItem("foldie:page-turns:b", JSON.stringify({ lid: "90", front: 0, back: -90, base: null }));
    expect(loadTurns("b")).toEqual({ back: -90 });
    expect(loadPicks(copy)).toEqual({ zebra: { fill: "#CFD9E4", inks: ["#3A3836"] } });
    localStorage.setItem("foldie:pattern-colours:b", JSON.stringify({ zebra: { fill: "red" }, tiger: 4, nope: { fill: "#CFD9E4" }, dots: { fill: "#CFD9E4", inks: ["red"] } }));
    expect(loadPicks("b")).toEqual({ dots: { fill: "#CFD9E4", inks: [null] } });
  });

  it("keeps each design's paper and size to print at, and drops or copies them with it", () => {
    storeDesign("a", "cube", page("one"));
    storeDesign("b", "cube", page("two"));
    expect(loadPrint("a")).toBeNull();
    storePrint("a", { paper: "a5", scale: 0.7 });
    expect(loadPrint("a")).toEqual({ paper: "a5", scale: 0.7 });
    expect(loadPrint("b")).toBeNull();

    const copy = duplicateDesign("a")!;
    expect(loadPrint(copy)).toEqual({ paper: "a5", scale: 0.7 });
    deleteDesign("a");
    expect(loadPrint("a")).toBeNull();
    storePrint("b", { paper: "a4", scale: 1 });
    deleteDesignsOn("cube");
    expect(loadPrint("b")).toBeNull();
    expect(loadPrint(copy)).toBeNull();
  });

  it("keeps many designs on one template, each called My [template] Design", () => {
    expect(storeDesign("a", "cube", page("one"))).toBe(true);
    expect(storeDesign("b", "cube", page("two"))).toBe(true);
    expect(designsOn("cube").map((d) => d.name).sort()).toEqual(["My Cube Design", "My Cube Design"]);
    expect(loadDesignPages("a", cube.faces)?.front).toBeDefined();
  });

  it("calls a design on a built-in template My [template] Design, and on a gone one My Design", () => {
    expect(defaultName("tea-box")).toBe("My Classic box Design");
    // Too long with "My".
    expect(defaultName("little-house")).toBe("Gingerbread house Design");
    expect(defaultName("gone")).toBe("My Design");
  });

  it("keeps each design's pages under a key of its own, the list holding only names", () => {
    storeDesign("a", "cube", page("one"));
    expect(localStorage.getItem(designKey("a"))).toContain("one");
    expect(localStorage.getItem(DESIGNS_KEY)).not.toContain("one");
  });

  it("lists the design changed last first", () => {
    storeDesign("a", "cube", page("one"));
    storeDesign("b", "pyramid", {});
    storeDesign("a", "cube", page("again"));
    expect(loadDesigns().map((d) => d.id)).toEqual(["a", "b"]);
    expect(getDesignInfo("a")?.name).toBe("My Cube Design");
  });

  it("renames, copies and deletes a design", () => {
    storeDesign("a", "cube", page("one"));
    expect(renameDesign("a", "  For Mia  ")).toBe(true);
    expect(getDesignInfo("a")?.name).toBe("For Mia");
    expect(renameDesign("a", "   ")).toBe(false);

    const copy = duplicateDesign("a")!;
    expect(getDesignInfo(copy)).toMatchObject({ name: "For Mia copy", template: "cube" });
    expect(localStorage.getItem(designKey(copy))).toBe(localStorage.getItem(designKey("a")));

    deleteDesign("a");
    expect(getDesignInfo("a")).toBeNull();
    expect(localStorage.getItem(designKey("a"))).toBeNull();
    expect(getDesignInfo(copy)).not.toBeNull();
  });

  it("takes every design on a template away with it", () => {
    storeDesign("a", "cube", {});
    storeDesign("b", "cube", {});
    storeDesign("c", "pyramid", {});
    deleteDesignsOn("cube");
    expect(loadDesigns().map((d) => d.id)).toEqual(["c"]);
    expect(localStorage.getItem(designKey("a"))).toBeNull();
  });

  it("moves designs kept the old way, one per template, into the list", () => {
    localStorage.setItem(SAVED_KEY, JSON.stringify([{ id: "t1", net: { ...cubeCustomNet(), id: "t1", name: "Lantern" }, tabs: [], sides: {}, saved: 1 }]));
    localStorage.setItem("foldie:design:cube", JSON.stringify(page("old note")));
    localStorage.setItem("foldie:design:my-t1", JSON.stringify({}));
    localStorage.setItem("foldie:design:custom", JSON.stringify({}));

    const list = loadDesigns();
    expect(list.map((d) => [d.name, d.template]).sort()).toEqual([
      ["My Cube Design", "cube"],
      ["My Lantern Design", "my-t1"],
    ]);
    const old = list.find((d) => d.template === "cube")!;
    expect(localStorage.getItem(designKey(old.id))).toContain("old note");
    expect(Object.keys(localStorage).filter((k) => k.startsWith("foldie:design:"))).toEqual([]);
  });
});

describe("a new design's name", () => {
  beforeEach(() => localStorage.clear());

  /** Keeps a template of the user's called `name`; its slug. */
  const template = (name: string) => {
    localStorage.setItem(SAVED_KEY, JSON.stringify([{ id: "t1", net: { ...cubeCustomNet(), id: "t1", name }, tabs: [], sides: {}, saved: 1 }]));
    return "my-t1";
  };

  it("says My only once where the template's name already starts with it", () => {
    expect(defaultName(template("My Template"))).toBe("My Template Design");
  });

  it("calls a design on a template called just My, My Design", () => {
    expect(defaultName(template("My"))).toBe("My Design");
  });

  it("takes my run into a word, as in myWhatever, MyBox or my-box, as the user's own My", () => {
    expect(defaultName(template("myWhatever"))).toBe("myWhatever Design");
    expect(defaultName(template("MyBox"))).toBe("MyBox Design");
    expect(defaultName(template("my-box"))).toBe("my-box Design");
    expect(defaultName(template("My2"))).toBe("My2 Design");
  });

  it("still says My before a word that only begins with my, as in Mylar", () => {
    expect(defaultName(template("Mylar Box"))).toBe("My Mylar Box Design");
    expect(defaultName(template("myrtle"))).toBe("My myrtle Design");
  });

  it("says Design only once where the template's name already ends with it", () => {
    expect(defaultName(template("Lantern Design"))).toBe("My Lantern Design");
    expect(defaultName(template("my design"))).toBe("my design");
  });

  it("leaves out its own My first where the name would be too long", () => {
    expect(defaultName(template("Lantern for Gran"))).toBe("Lantern for Gran Design");
  });

  it("cuts a name still too long after a whole word, marked with an ellipsis", () => {
    expect(defaultName(template("A very long lantern name"))).toBe("A very long… Design");
  });

  it("cuts into a first word too long to keep whole", () => {
    expect(defaultName(template("Supercalifragilisticexp"))).toBe("Supercalifragili… Design");
  });

  it("keeps the user's own my when cutting", () => {
    expect(defaultName(template("my very long lantern"))).toBe("my very long… Design");
  });

  it("cuts a long design's name after a whole word for its copy", () => {
    storeDesign("a", "cube", {}, "A very long lantern name");
    expect(getDesignInfo(duplicateDesign("a")!)?.name).toBe("A very long… copy");
  });
});
