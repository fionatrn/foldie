import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDesignInfo, loadDesigns, storeDesign } from "@/lib/designs";
import DesignsPage from "./page";

const push = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => "/designs", useRouter: () => ({ push }) }));

const shelf = () => screen.getByRole("region", { name: "Your designs" });
const tiles = () => within(shelf()).queryAllByRole("button").filter((b) => b.hasAttribute("aria-pressed"));
const card = () => screen.getByRole("complementary", { name: "Selected design" });
/** The small card of a design on the shelf, its buttons with it. */
const smallCard = (name: string) => within(within(shelf()).getByRole("button", { name }).closest("li")!);

describe("designs page", () => {
  beforeEach(() => {
    localStorage.clear();
    push.mockClear();
  });

  it("has only the way to a new design while there are none", () => {
    render(<DesignsPage />);
    expect(within(shelf()).getByRole("link", { name: /new design/i })).toHaveAttribute("href", "/templates");
    expect(tiles()).toEqual([]);
    expect(screen.queryByRole("complementary", { name: "Selected design" })).toBeNull();
  });

  it("lists every design, last changed first, the first picked with its template", () => {
    storeDesign("a", "cube", {});
    storeDesign("b", "pyramid", {});
    render(<DesignsPage />);
    expect(tiles().map((t) => t.getAttribute("aria-label"))).toEqual(["My Pyramid Design", "My Cube Design"]);
    expect(within(card()).getByRole("heading", { level: 2 })).toHaveTextContent("My Pyramid Design");
    expect(within(card()).getByText("Template").nextSibling).toHaveTextContent("Pyramid");
    expect(screen.getByRole("link", { name: /keep designing/i })).toHaveAttribute("href", "/design/b");
    expect(screen.getByRole("link", { name: "Export" })).toHaveAttribute("href", "/design/b/print");
  });

  it("opens a design on a double-click", async () => {
    const user = userEvent.setup();
    storeDesign("a", "cube", {});
    render(<DesignsPage />);
    await user.dblClick(tiles()[0]);
    expect(push).toHaveBeenCalledWith("/design/a");
  });

  it("renames a design on a double-click on its name", async () => {
    const user = userEvent.setup();
    storeDesign("a", "cube", {});
    render(<DesignsPage />);
    await user.dblClick(within(shelf()).getByText("My Cube Design"));
    const field = screen.getByRole("textbox", { name: "Design name" });
    await user.clear(field);
    await user.type(field, "For Mia{Enter}");
    expect(getDesignInfo("a")?.name).toBe("For Mia");
    expect(within(shelf()).getByRole("button", { name: "For Mia" })).toBeInTheDocument();
  });

  it("copies the picked design and picks the copy", async () => {
    const user = userEvent.setup();
    storeDesign("a", "cube", {});
    render(<DesignsPage />);
    await user.click(within(card()).getByRole("button", { name: "Copy My Cube Design" }));
    expect(loadDesigns()).toHaveLength(2);
    expect(within(card()).getByRole("heading", { level: 2 })).toHaveTextContent("My Cube Design copy");
  });

  it("deletes the picked design once asked", async () => {
    const user = userEvent.setup();
    storeDesign("a", "cube", {});
    storeDesign("b", "cube", {});
    render(<DesignsPage />);
    await user.click(within(card()).getByRole("button", { name: "Delete My Cube Design" }));
    await user.click(within(screen.getByRole("alertdialog", { name: "Delete My Cube Design?" })).getByRole("button", { name: "Delete" }));
    expect(loadDesigns().map((d) => d.id)).toEqual(["a"]);
    expect(tiles().map((t) => t.getAttribute("aria-label"))).toEqual(["My Cube Design"]);
  });

  it("copies, deletes and downloads a design from its small card, without picking it first", async () => {
    const user = userEvent.setup();
    storeDesign("a", "cube", {}, "Older");
    storeDesign("b", "cube", {}, "Newer");
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const names: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    render(<DesignsPage />);
    await user.click(tiles()[0]);
    await user.click(smallCard("Older").getByRole("button", { name: "Download Older" }));
    click.mockRestore();
    expect(names).toEqual(["Older.foldie.json"]);

    await user.click(smallCard("Older").getByRole("button", { name: "Delete Older" }));
    await user.click(within(screen.getByRole("alertdialog", { name: "Delete Older?" })).getByRole("button", { name: "Delete" }));
    expect(loadDesigns().map((d) => d.id)).toEqual(["b"]);
    expect(within(card()).getByRole("heading", { level: 2 })).toHaveTextContent("Newer");

    await user.click(smallCard("Newer").getByRole("button", { name: "Copy Newer" }));
    expect(within(card()).getByRole("heading", { level: 2 })).toHaveTextContent("Newer copy");
  });

  it("downloads the picked design as a file of its own", async () => {
    const user = userEvent.setup();
    storeDesign("a", "cube", {}, "Sweet cube");
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => (blobs.push(b), "blob:x"));
    URL.revokeObjectURL = vi.fn();
    const clicked: HTMLAnchorElement[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this);
    });
    render(<DesignsPage />);
    await user.click(within(card()).getByRole("button", { name: "Download Sweet cube" }));
    click.mockRestore();
    expect(clicked.map((a) => a.download)).toEqual(["Sweet cube.foldie.json"]);
    expect(JSON.parse(await blobs[0].text())).toMatchObject({ foldie: "design", name: "Sweet cube", template: "cube" });
  });

  it("opens a design file as a new design, picked", async () => {
    const user = userEvent.setup();
    const file = JSON.stringify({ foldie: "design", version: 1, name: "From Mia", template: "cube", pages: {} });
    render(<DesignsPage />);
    await user.upload(within(shelf()).getByLabelText("Open a design file"), new File([file], "mia.foldie.json", { type: "application/json" }));
    expect(await within(shelf()).findByRole("button", { name: "From Mia" })).toHaveAttribute("aria-pressed", "true");
    expect(loadDesigns()).toHaveLength(1);
  });

  it("says so where a file can't be opened, and keeps the designs as they were", async () => {
    const user = userEvent.setup();
    storeDesign("a", "cube", {});
    render(<DesignsPage />);
    await user.upload(within(shelf()).getByLabelText("Open a design file"), new File(["hello"], "notes.json", { type: "application/json" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That file isn't a foldie design.");
    expect(loadDesigns().map((d) => d.id)).toEqual(["a"]);
  });
});
