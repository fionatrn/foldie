import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => "/design/new/cube" }));
// Images are read as they are named, with no canvas to shrink them in.
vi.mock("@/lib/design", async (original) => ({
  ...(await original<typeof import("@/lib/design")>()),
  readImage: async (file: File) => photo(file.name),
}));

const photo = (name: string) => `data:image/jpeg;base64,${name}`;

/** A tab with the site opened in it anew: it knows only what the browser kept. */
async function openTab() {
  vi.resetModules();
  const ui = await import("@testing-library/react");
  const { default: userEvent } = await import("@testing-library/user-event");
  const { ClientOnly } = await import("@/components/ClientOnly");
  const { DesignZone } = await import("./DesignZone");
  const { loadDesigns } = await import("@/lib/designs");
  const { photosKept } = await import("@/lib/photos");
  let left = () => {};

  return {
    /** Goes to a design's page, as a link in the site does: without loading the site again. */
    async goTo(at: { id: string } | { template: string }) {
      left();
      const host = document.body.appendChild(document.createElement("div"));
      const { unmount } = ui.render(<ClientOnly><DesignZone at={at} /></ClientOnly>, { container: host });
      left = () => {
        unmount();
        host.remove();
        left = () => {};
      };
      const see = ui.within(host);
      await see.findByRole("application", { name: "Net, zoomable" }, { timeout: 8000 });
      return {
        /** Puts photo `name` on `page` from the device. */
        async put(page: string, name: string) {
          const user = userEvent.setup();
          const pick = () => ui.within(see.getByRole("application", { name: "Net, zoomable" })).getByRole("button", { name: page });
          await user.click(pick());
          // The first click only let go of the page picked before.
          if (pick().getAttribute("aria-pressed") !== "true") await user.click(pick());
          await user.click(see.getByRole("button", { name: "Photo" }));
          await user.upload(host.querySelector<HTMLInputElement>('input[type="file"][accept^="image"]')!, new File(["x"], name, { type: "image/jpeg" }));
          await ui.waitFor(() => expect(shown(host)).toContain(photo(name)));
        },
        photos: () => shown(host),
      };
    },
    designId: () => loadDesigns()[0].id,
    /** Closes the tab once what was put in is kept. */
    async close() {
      await photosKept();
      left();
    },
  };
}

/** The photos drawn on the pages, each once; a photo that is not there shows as whatever stands in for it. */
const shown = (host: HTMLElement) =>
  [...new Set([...host.querySelectorAll("image")].map((i) => i.getAttribute("href")!))].filter((src) => /^(data:image\/jpeg|foldie-photo)/.test(src)).sort();

beforeEach(() => {
  localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("photos on a design", () => {
  it("are all there when it is opened again later and worked on further, time after time", async () => {
    const first = await openTab();
    const made = await first.goTo({ template: "cube" });
    await made.put("Front", "one.jpg");
    await made.put("Lid", "two.jpg");
    const id = first.designId();
    await first.close();

    const second = await openTab();
    const again = await second.goTo({ id });
    expect(again.photos()).toEqual([photo("one.jpg"), photo("two.jpg")]);
    await again.put("Back", "three.jpg");
    await second.close();

    const third = await openTab();
    expect((await third.goTo({ id })).photos()).toEqual([photo("one.jpg"), photo("three.jpg"), photo("two.jpg")]);
    await third.close();
  });

  it("are there in a tab that was open before they were put on in another", async () => {
    const early = await openTab();
    await early.goTo({ template: "cube" });
    const other = await openTab();
    await (await other.goTo({ template: "cube" })).put("Front", "one.jpg");
    const id = other.designId();
    await other.close();

    expect((await early.goTo({ id })).photos()).toEqual([photo("one.jpg")]);
    await early.close();
  });
});
