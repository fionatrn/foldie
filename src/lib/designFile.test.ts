import { beforeEach, describe, expect, it } from "vitest";
import { normalizeDesign } from "./design";
import { designFile, openDesignFile, templateFile } from "./designFile";
import { getDesignInfo, loadDesignPages, loadDesigns, loadPicks, loadPrint, loadTurns, storeDesign, storePicks, storePrint, storeTurns } from "./designs";
import { loadSaved, SAVED_KEY } from "./finish";
import { loadNet } from "./useDesign";
import { cubeCustomNet, EXAMPLE_DESIGNS, getTemplate } from "./templates";

const cube = getTemplate("cube")!;
const PHOTO = "data:image/png;base64,AAAA";
const pages = { front: { fill: "#F4B6C4", pattern: "dots" as const, image: PHOTO, elements: [{ id: "t", kind: "text" as const, text: "hi you", x: 0, y: 0, size: 8, rotate: 0 }] } };

/** A template of the user's own, kept as `id`. */
const ownTemplate = (id: string, name = "Lantern") => ({ id, net: { ...cubeCustomNet(), id, name }, tabs: [], sides: {}, windows: [], lines: [], profiles: [], saved: 1 });

beforeEach(() => localStorage.clear());

describe("design files", () => {
  it("takes a design out as a file and back in as a new design beside it, pages, photo and print set-up and all", () => {
    storeDesign("a", "cube", pages, "Sweet cube");
    storePrint("a", { paper: "a5", scale: 0.8 });
    storePicks("a", { zebra: { fill: "#CFD9E4", inks: ["#3A3836"] } });
    storeTurns("a", { lid: 90 });
    const file = designFile("a")!;
    expect(file.name).toBe("Sweet cube.foldie.json");

    const opened = openDesignFile(file.text);
    expect(opened.ok).toBe(true);
    const id = opened.ok ? opened.id : "";
    expect(id).not.toBe("a");
    expect(loadDesigns().map((d) => d.id).sort()).toEqual(["a", id].sort());
    expect(getDesignInfo(id)).toMatchObject({ name: "Sweet cube", template: "cube" });
    expect(loadDesignPages(id, cube.faces)).toEqual(loadDesignPages("a", cube.faces));
    expect(loadDesignPages(id, cube.faces)!.front.image).toBe(PHOTO);
    expect(loadPrint(id)).toEqual({ paper: "a5", scale: 0.8 });
    expect(loadPicks(id)).toEqual({ zebra: { fill: "#CFD9E4", inks: ["#3A3836"] } });
    expect(loadTurns(id)).toEqual({ lid: 90 });
  });

  it("carries the user's own template along: opened where it is gone, it comes back with the design", () => {
    localStorage.setItem(SAVED_KEY, JSON.stringify([ownTemplate("t1")]));
    storeDesign("a", "my-t1", {}, "Lantern design");
    const { text } = designFile("a")!;
    localStorage.clear();

    const opened = openDesignFile(text);
    expect(opened.ok).toBe(true);
    const info = getDesignInfo(opened.ok ? opened.id : "")!;
    expect(loadSaved().map((t) => t.net.name)).toEqual(["Lantern"]);
    expect(info.template).toBe(`my-${loadSaved()[0].id}`);
    expect(loadNet(info.template)).not.toBeNull();
  });

  it("uses the template of the user's that is the very same, rather than keeping it twice", () => {
    localStorage.setItem(SAVED_KEY, JSON.stringify([ownTemplate("t1")]));
    storeDesign("a", "my-t1", {});
    const opened = openDesignFile(designFile("a")!.text);
    expect(loadSaved()).toHaveLength(1);
    expect(getDesignInfo(opened.ok ? opened.id : "")!.template).toBe("my-t1");
  });

  it("keeps a template changed since as one of its own, the one here left as it is", () => {
    localStorage.setItem(SAVED_KEY, JSON.stringify([ownTemplate("t1")]));
    storeDesign("a", "my-t1", {});
    const { text } = designFile("a")!;
    localStorage.setItem(SAVED_KEY, JSON.stringify([ownTemplate("t1", "Changed")]));
    const opened = openDesignFile(text);
    const slug = getDesignInfo(opened.ok ? opened.id : "")!.template;
    expect(slug).not.toBe("my-t1");
    expect(loadSaved().map((t) => t.net.name).sort()).toEqual(["Changed", "Lantern"]);
    expect(loadNet(slug)!.name).toBe("Lantern");
  });

  it("turns away a file that is not a design, or on a template this site doesn't know, changing nothing", () => {
    storeDesign("a", "cube", pages);
    const before = { ...localStorage };
    expect(openDesignFile("not json")).toEqual({ ok: false, why: "broken" });
    expect(openDesignFile(JSON.stringify({ hello: 1 }))).toEqual({ ok: false, why: "broken" });
    expect(openDesignFile(JSON.stringify({ foldie: "design", version: 1, name: "X", template: "spaceship", pages: {} }))).toEqual({ ok: false, why: "template" });
    expect(openDesignFile(JSON.stringify({ foldie: "design", version: 1, name: "X", template: "my-gone", pages: {} }))).toEqual({ ok: false, why: "template" });
    expect({ ...localStorage }).toEqual(before);
  });

  it("turns away a file too big for what storage has left, losing nothing: no half-kept template either", () => {
    localStorage.setItem(SAVED_KEY, JSON.stringify([ownTemplate("t1")]));
    storeDesign("a", "my-t1", pages);
    const { text } = designFile("a")!;
    localStorage.clear();
    storeDesign("b", "cube", pages);
    const before = { ...localStorage };
    // Room for a template, none for a design.
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.startsWith("foldie:my-design:")) throw new DOMException("full", "QuotaExceededError");
      set.call(this, key, value);
    };
    try {
      expect(openDesignFile(text)).toEqual({ ok: false, why: "full" });
    } finally {
      Storage.prototype.setItem = set;
    }
    expect({ ...localStorage }).toEqual(before);
  });

  it("takes a template out as a file too, opened as a new design on it: ours with its example design, the user's own blank", () => {
    const heart = templateFile("heart-box")!;
    expect(heart.name).toBe("Heart box.foldie.json");
    localStorage.setItem(SAVED_KEY, JSON.stringify([ownTemplate("t1")]));
    const lantern = templateFile("my-t1")!;
    expect(lantern.name).toBe("Lantern.foldie.json");
    localStorage.clear();

    const a = openDesignFile(heart.text);
    const onHeart = getDesignInfo(a.ok ? a.id : "")!;
    expect(onHeart).toMatchObject({ template: "heart-box", name: "My Heart box Design" });
    const net = getTemplate("heart-box")!;
    expect(loadDesignPages(onHeart.id, net.faces)).toEqual(normalizeDesign(EXAMPLE_DESIGNS["heart-box"], net.faces));

    const b = openDesignFile(lantern.text);
    const onLantern = getDesignInfo(b.ok ? b.id : "")!;
    expect(loadSaved().map((t) => t.net.name)).toEqual(["Lantern"]);
    expect(loadDesignPages(onLantern.id, loadNet(onLantern.template)!.faces)).toEqual({});
    expect(templateFile("spaceship")).toBeNull();
  });
});
