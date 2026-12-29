import "fake-indexeddb/auto";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Design } from "@/lib/design";
import { loadDesigns, storeDesign } from "@/lib/designs";
import { notePhotoShape } from "@/lib/photoShape";
import { openPhotos } from "@/lib/photos";
import type { DesignAt } from "@/lib/useDesign";
import { DesignZone } from "./DesignZone";

// A design closed and opened again, its photos kept in the large store as in a browser.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/design/new/cube" }));
vi.mock("@/lib/design", async (original) => ({
  ...(await original<typeof import("@/lib/design")>()),
  readImage: async (file: File) => `data:image/png;base64,${file.name}`,
}));

beforeAll(() => openPhotos());
beforeEach(() => localStorage.clear());

const src = (name: string) => `data:image/png;base64,${name}`;
const png = (name: string) => new File(["x"], name, { type: "image/png" });
const surface = () => screen.getByRole("application", { name: "Net, zoomable" });
const page = (name: string) => within(surface()).getByRole("button", { name });
const tools = () => screen.getByRole("complementary", { name: "Page tools" });
/** The design opened at `at`, with its Lid picked and the photos to pick showing. */
async function open(at: DesignAt = { template: "cube" }) {
  const r = render(<DesignZone at={at} />);
  fireEvent.click(page("Lid"));
  await userEvent.click(within(tools()).getByRole("button", { name: "Photo" }));
  return r;
}
const drop = (...names: string[]) => fireEvent.drop(tools(), { dataTransfer: { types: ["Files"], files: names.map(png) } });
const cards = () => within(within(tools()).getByRole("group", { name: "Photos" })).getAllByRole("button").slice(1);
const nameOf = (url: string | null) => url!.split(",")[1];
const shown = () => cards().map((c) => nameOf(c.querySelector("img")!.getAttribute("src")));
const on = (name = "Lid") => [...page(name).querySelectorAll("image")].map((i) => nameOf(i.getAttribute("href")));

describe("photos of a design that is opened again", () => {
  it("are all there, on the page and to pick, after uploading, picking and pasting, and can be worked on", async () => {
    ["a", "b", "c", "d"].forEach((n) => notePhotoShape(src(n), 1.5));
    const first = await open();
    await userEvent.upload(tools().querySelector<HTMLInputElement>('input[type="file"]')!, [png("a"), png("b"), png("c")]);
    await waitFor(() => expect(shown()).toEqual(["a", "b", "c"]));
    fireEvent.click(cards()[1]);
    fireEvent.paste(document.body, { clipboardData: { files: [png("d")], getData: () => "" } });
    await waitFor(() => expect(on()).toEqual(["a", "b", "d"]));
    expect(shown()).toEqual(["d", "a", "b", "c"]);
    first.unmount();
    expect(JSON.stringify(localStorage)).not.toContain("data:image/");

    const id = loadDesigns()[0].id;
    const second = await open({ id });
    expect(on()).toEqual(["a", "b", "d"]);
    expect(shown()).toEqual(["d", "a", "b", "c"]);
    fireEvent.click(cards()[3]);
    fireEvent.click(cards()[1]);
    expect(on()).toEqual(["b", "d", "c"]);
    second.unmount();

    await open({ id });
    expect(on()).toEqual(["b", "d", "c"]);
    expect(shown()).toEqual(["d", "a", "b", "c"]);
  });

  it("still has the ones that are on no page: never put on one, or taken off", async () => {
    storeDesign("kept", "cube", { lid: { fill: "#FFFFFF", pattern: "none", image: src("old"), elements: [] } } satisfies Design);
    const { unmount } = await open({ id: "kept" });
    drop("a", "b");
    await screen.findByRole("button", { name: "Photo 3" });
    expect(shown()).toEqual(["a", "b", "old"]);
    fireEvent.click(cards()[2]);
    expect(shown()).toEqual(["a", "b", "old"]);
    unmount();

    await open({ id: "kept" });
    expect(shown()).toEqual(["a", "b", "old"]);
    expect(cards().map((c) => c.getAttribute("aria-pressed"))).toEqual(["false", "false", "false"]);
  });

  it("has them in a new design too, before anything is put on a page", async () => {
    const { unmount } = await open();
    drop("a");
    await screen.findByRole("button", { name: "Photo 1" });
    unmount();
    await open({ id: loadDesigns()[0].id });
    expect(shown()).toEqual(["a"]);
  });
});
