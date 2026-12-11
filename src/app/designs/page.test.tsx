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
});
