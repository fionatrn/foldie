import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Design } from "./design";
import { getTemplate } from "./templates";

const cube = getTemplate("cube")!;
/** A photo as `readImage` hands it over, told apart by `n`. */
const photo = (n: number) => `data:image/jpeg;base64,${String(n).padStart(4, "0").repeat(500)}`;
const page = (n: number): Design => ({ front: { fill: "#FFFFFF", pattern: "none", elements: [], image: photo(n) } });

const DAY = 24 * 60 * 60 * 1000;

/** The site opened anew: only what the browser kept is still there. */
async function visit() {
  vi.resetModules();
  const photos = await import("./photos");
  await photos.openPhotos();
  return { ...photos, ...(await import("./designs")), ...(await import("./designFile")) };
}

afterEach(() => vi.useRealTimers());
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
});

describe("photos in designs", () => {
  it("are there again on the next visit, without filling local storage", async () => {
    const first = await visit();
    expect(first.storeDesign("a", "cube", page(1))).toBe(true);
    await first.photosKept();
    expect(JSON.stringify(localStorage).length).toBeLessThan(1000);

    const next = await visit();
    expect(next.loadDesignPages("a", cube.faces)!.front.image).toBe(photo(1));
  });

  it("go out in a design file and come back in with it", async () => {
    const first = await visit();
    first.storeDesign("a", "cube", page(1));
    const { text } = first.designFile("a")!;
    expect(text).toContain(photo(1));

    localStorage.clear();
    globalThis.indexedDB = new IDBFactory();
    const elsewhere = await visit();
    const opened = elsewhere.openDesignFile(text);
    expect(opened.ok && elsewhere.loadDesignPages(opened.id, cube.faces)!.front.image).toBe(photo(1));
  });

  it("kept the old way, in local storage, move over when the site opens", async () => {
    localStorage.setItem("foldie:my-designs", JSON.stringify([{ id: "old", name: "Old", template: "cube", created: 1, updated: 1 }]));
    localStorage.setItem("foldie:my-design:old", JSON.stringify(page(1)));

    const first = await visit();
    expect(first.loadDesignPages("old", cube.faces)!.front.image).toBe(photo(1));
    expect(JSON.stringify(localStorage).length).toBeLessThan(1000);
    expect((await visit()).loadDesignPages("old", cube.faces)!.front.image).toBe(photo(1));
  });

  it("stay for a copy when the design they came with is deleted", async () => {
    const first = await visit();
    first.storeDesign("a", "cube", page(1));
    const copy = first.duplicateDesign("a")!;
    first.deleteDesign("a");
    await first.photosKept();
    vi.setSystemTime(Date.now() + 8 * DAY);
    await visit();
    expect((await visit()).loadDesignPages(copy, cube.faces)!.front.image).toBe(photo(1));
  });

  it("go once no design has used them for a week", async () => {
    const first = await visit();
    first.storeDesign("a", "cube", page(1));
    await first.photosKept();
    const raw = localStorage.getItem("foldie:my-design:a")!;
    first.deleteDesign("a");

    vi.setSystemTime(Date.now() + DAY);
    const soon = await visit();
    expect(JSON.stringify(soon.unpackPhotos(raw))).toContain(photo(1));
    vi.setSystemTime(Date.now() + 8 * DAY);
    await visit();
    const late = await visit();
    expect(JSON.stringify(late.unpackPhotos(raw))).not.toContain(photo(1));
  });

  it("put in by another tab are found when its change is heard of", async () => {
    const here = await visit();
    const there = await visit();
    there.storeDesign("a", "cube", page(1));
    await there.photosKept();
    const heard = new Promise<void>((yes) => here.subscribeDesigns(yes));
    window.dispatchEvent(new StorageEvent("storage", { key: "foldie:my-designs" }));
    await heard;
    expect(here.loadDesignPages("a", cube.faces)!.front.image).toBe(photo(1));
  });

  it("stay in the design where the browser has no large store", async () => {
    globalThis.indexedDB = { open: () => { throw new DOMException("no", "SecurityError"); } } as unknown as IDBFactory;
    const first = await visit();
    first.storeDesign("a", "cube", page(1));
    expect((await visit()).loadDesignPages("a", cube.faces)!.front.image).toBe(photo(1));
  });

  it("keep their name in a design where they can't be read for once", async () => {
    const first = await visit();
    first.storeDesign("a", "cube", page(1));
    await first.photosKept();
    const store = globalThis.indexedDB;
    globalThis.indexedDB = { open: () => { throw new DOMException("no", "UnknownError"); } } as unknown as IDBFactory;
    const bad = await visit();
    bad.storeDesign("a", "cube", bad.loadDesignPages("a", cube.faces)!);
    globalThis.indexedDB = store;
    expect((await visit()).loadDesignPages("a", cube.faces)!.front.image).toBe(photo(1));
  });

  it("that don't fit are told of, and tried again with the next change", async () => {
    const first = await visit();
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    first.storeDesign("a", "cube", page(1));
    await first.photosKept();
    expect(first.photosFit()).toBe(false);
    put.mockRestore();
    first.storeDesign("a", "cube", page(1));
    await first.photosKept();
    expect(first.photosFit()).toBe(true);
    expect((await visit()).loadDesignPages("a", cube.faces)!.front.image).toBe(photo(1));
  });

  it("that didn't fit are tried again even after another design was kept", async () => {
    const first = await visit();
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    first.storeDesign("a", "cube", page(1));
    await first.photosKept();
    put.mockRestore();
    first.storeDesign("b", "cube", page(2));
    await first.photosKept();
    expect(first.photosFit()).toBe(true);
    first.storeDesign("a", "cube", page(1));
    await first.photosKept();
    expect((await visit()).loadDesignPages("a", cube.faces)!.front.image).toBe(photo(1));
  });

  it("are waited for on a computer that takes its time to read them", async () => {
    const first = await visit();
    first.storeDesign("a", "cube", page(1));
    await first.photosKept();

    vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });
    const getAll = IDBObjectStore.prototype.getAll;
    const slow = vi.spyOn(IDBObjectStore.prototype, "getAll").mockImplementation(function (this: IDBObjectStore) {
      const request = getAll.call(this);
      return {
        get result() { return request.result; },
        set onsuccess(done: () => void) { request.onsuccess = () => void setTimeout(done, 8000); },
      } as unknown as IDBRequest<unknown[]>;
    });
    vi.resetModules();
    const photos = await import("./photos");
    const designs = await import("./designs");
    const opened = photos.openPhotos();
    for (let s = 0; s < 10; s++) {
      await new Promise((yes) => setImmediate(yes));
      await vi.advanceTimersByTimeAsync(1000);
    }
    await opened;
    slow.mockRestore();
    expect(designs.loadDesignPages("a", cube.faces)!.front.image).toBe(photo(1));
  });

  it("are waited for before the designs show", async () => {
    vi.resetModules();
    const first = await visit();
    first.storeDesign("a", "cube", page(1));
    await first.photosKept();
    vi.resetModules();
    const designs = await import("./designs");
    const told = new Promise<void>((yes) => designs.subscribeDesigns(yes));
    expect(designs.designsSnapshot()).toEqual([]);
    await told;
    expect(designs.designsSnapshot().map((d) => d.id)).toEqual(["a"]);
  });

  it("on no page are kept with their design, its copy and its file, past the week", async () => {
    const first = await visit();
    first.storeDesign("a", "cube", page(1), undefined, [photo(1), photo(2)]);
    const copy = first.duplicateDesign("a")!;
    const { text } = first.designFile("a")!;
    await first.photosKept();
    expect(JSON.stringify(localStorage).length).toBeLessThan(2000);
    vi.setSystemTime(Date.now() + 8 * DAY);
    await visit();
    const next = await visit();
    expect(next.loadRow("a")).toEqual([photo(1), photo(2)]);
    expect(next.loadRow(copy)).toEqual([photo(1), photo(2)]);
    const opened = next.openDesignFile(text);
    expect(opened.ok && next.loadRow(opened.id)).toEqual([photo(1), photo(2)]);
    next.deleteDesign("a");
    expect(next.loadRow("a")).toEqual([]);
  });

  it("on no page are not lost where they can't be read for once", async () => {
    const first = await visit();
    first.storeDesign("a", "cube", page(1), undefined, [photo(1), photo(2)]);
    await first.photosKept();
    const store = globalThis.indexedDB;
    globalThis.indexedDB = { open: () => { throw new DOMException("no", "UnknownError"); } } as unknown as IDBFactory;
    const bad = await visit();
    bad.storeDesign("a", "cube", bad.loadDesignPages("a", cube.faces)!, undefined, bad.loadRow("a"));
    globalThis.indexedDB = store;
    expect((await visit()).loadRow("a")).toEqual([photo(1), photo(2)]);
  });

  it("on no page take no room from the designs where the browser has no large store", async () => {
    globalThis.indexedDB = { open: () => { throw new DOMException("no", "SecurityError"); } } as unknown as IDBFactory;
    const first = await visit();
    first.storeDesign("a", "cube", page(1), undefined, [photo(1), photo(2)]);
    expect(JSON.stringify(localStorage)).not.toContain(photo(2));
    expect(first.loadDesignPages("a", cube.faces)!.front.image).toBe(photo(1));
  });
});
