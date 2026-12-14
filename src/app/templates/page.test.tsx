import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadDesigns, storeDesign } from "@/lib/designs";
import { SAVED_KEY } from "@/lib/finish";
import { cubeCustomNet } from "@/lib/templates";
import TemplatesPage from "./page";

const push = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => "/templates", useRouter: () => ({ push }) }));

const grid = () => screen.getByRole("region", { name: "Pick a template to fold" });

const saveMine = (n: number) =>
  localStorage.setItem(
    SAVED_KEY,
    JSON.stringify(Array.from({ length: n }, (_, i) => ({ id: `t${i}`, net: { ...cubeCustomNet(), id: `t${i}`, name: `Mine ${i}` }, tabs: [], sides: {}, saved: i }))),
  );

describe("templates page", () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = "";
  });

  it("shows the templates, in Figma order and then the boxes, on the first shelf", () => {
    render(<TemplatesPage />);
    expect(screen.getByRole("tab", { name: "Templates" })).toHaveAttribute("aria-selected", "true");
    const choices = within(screen.getByRole("tabpanel")).getAllByRole("button");
    const names = ["Cube", "Gift box", "Little house", "Pyramid", "Tent card", "Tea box", "Heart box", "Cake box", "Cake slice", "Display box", "Shop box", "Photo booth", "Ticket dispenser"];
    expect(choices).toHaveLength(names.length);
    names.forEach((name, i) => expect(choices[i]).toHaveAccessibleName(name));
    expect(screen.queryByRole("link", { name: /create your own/i })).toBeNull();
  });

  it("keeps Create your own and the user's templates on their own shelf", async () => {
    const user = userEvent.setup();
    saveMine(2);
    render(<TemplatesPage />);
    await user.click(screen.getByRole("tab", { name: "Your templates" }));
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByRole("link", { name: /create your own/i })).toHaveAttribute("href", "/templates/new");
    const tiles = within(panel).getAllByRole("button").filter((b) => b.hasAttribute("aria-pressed"));
    expect(tiles.map((b) => b.getAttribute("aria-label"))).toEqual(["Mine 0", "Mine 1"]);
  });

  it("starts Create your own from a new cube, not the template last open in the editor", async () => {
    const user = userEvent.setup();
    saveMine(1);
    localStorage.setItem("foldie:custom-net", JSON.stringify({ ...cubeCustomNet(), id: "t0", name: "Mine 0" }));
    render(<TemplatesPage />);
    await user.click(screen.getByRole("tab", { name: "Your templates" }));
    await user.click(screen.getByRole("link", { name: /create your own/i }));
    expect(JSON.parse(localStorage.getItem("foldie:custom-net")!)).toEqual(cubeCustomNet());
  });

  it("renames one of the user's templates on a double-click on its name", async () => {
    const user = userEvent.setup();
    saveMine(1);
    render(<TemplatesPage />);
    await user.click(screen.getByRole("tab", { name: "Your templates" }));
    await user.dblClick(within(screen.getByRole("tabpanel")).getByText("Mine 0"));
    const field = screen.getByRole("textbox", { name: "Template name" });
    await user.clear(field);
    await user.type(field, "Lantern{Enter}");

    expect(within(screen.getByRole("tabpanel")).getByRole("button", { name: "Lantern" })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(SAVED_KEY)!)[0].net.name).toBe("Lantern");
  });

  it("opens one of the user's templates in the editor from its edit button", async () => {
    const user = userEvent.setup();
    saveMine(2);
    render(<TemplatesPage />);
    await user.click(screen.getByRole("tab", { name: "Your templates" }));
    const edit = screen.getByRole("link", { name: "Edit Mine 1" });
    expect(edit).toHaveAttribute("href", "/templates/new");
    await user.click(edit);
    expect(JSON.parse(localStorage.getItem("foldie:custom-net") ?? "{}")).toMatchObject({ id: "t1", name: "Mine 1" });
  });

  it("shows the designs on the selected template, each opening where it was left", () => {
    storeDesign("a", "cube", {});
    storeDesign("b", "cube", {});
    storeDesign("c", "pyramid", {});
    render(<TemplatesPage />);
    const info = screen.getByRole("complementary", { name: "Selected template" });
    const mine = within(within(info).getByRole("region", { name: "Your designs" })).getAllByRole("link");
    expect(mine.map((l) => l.getAttribute("href"))).toEqual(["/design/b", "/design/a"]);
    expect(screen.getByRole("link", { name: /new design/i })).toHaveAttribute("href", "/design/new/cube");
    expect(screen.getByRole("link", { name: "All designs" })).toHaveAttribute("href", "/designs");
  });

  it("deletes one of the user's templates, its designs with it, once asked", async () => {
    const user = userEvent.setup();
    saveMine(2);
    storeDesign("a", "my-t1", {});
    storeDesign("b", "cube", {});
    render(<TemplatesPage />);
    await user.click(screen.getByRole("tab", { name: "Your templates" }));

    await user.click(screen.getByRole("button", { name: "Delete Mine 1" }));
    const ask = screen.getByRole("alertdialog", { name: "Delete Mine 1?" });
    expect(ask).toHaveTextContent("Its design goes with it.");
    await user.click(within(ask).getByRole("button", { name: "Keep it" }));
    expect(JSON.parse(localStorage.getItem(SAVED_KEY)!)).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Delete Mine 1" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    expect(JSON.parse(localStorage.getItem(SAVED_KEY)!).map((t: { id: string }) => t.id)).toEqual(["t0"]);
    expect(loadDesigns().map((d) => d.id)).toEqual(["b"]);
  });

  it("opens on the user's shelf with the template just saved selected and scrolled to", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    saveMine(3);
    window.location.hash = "my-t2";
    render(<TemplatesPage />);
    expect(screen.getByRole("tab", { name: "Your templates" })).toHaveAttribute("aria-selected", "true");
    expect(within(screen.getByRole("tabpanel")).getByRole("button", { name: "Mine 2" })).toHaveAttribute("aria-pressed", "true");
    expect(scroll.mock.contexts[0]).toBe(within(screen.getByRole("tabpanel")).getByRole("button", { name: "Mine 2" }).closest("li"));
  });

  it("starts with the cube selected and describes it on the left", () => {
    render(<TemplatesPage />);
    expect(within(grid()).getByRole("button", { name: "Cube" })).toHaveAttribute("aria-pressed", "true");
    const info = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(grid()).getByRole("heading", { level: 1 })).toHaveTextContent("Pick a template to fold");
    expect(within(info).getByRole("heading", { level: 2 })).toHaveTextContent("Cube");
    expect(info).toHaveTextContent("Six equal squares. The classic photo cube.");
    expect(within(info).getByText("Pages").nextSibling).toHaveTextContent("6");
    expect(within(info).getByText("Glue tabs").nextSibling).toHaveTextContent("7");
  });

  it("counts a box's glue tabs apart from its other flaps", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    await user.click(within(grid()).getByRole("button", { name: "Tea box" }));
    const info = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(info).getByText("Glue tabs").nextSibling).toHaveTextContent("1");
    expect(within(info).getByText("Flaps").nextSibling).toHaveTextContent("6");
  });

  it("selects another template on click and designs on that one", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    expect(screen.getByRole("link", { name: /design it/i })).toHaveAttribute("href", "/design/new/cube");

    await user.click(within(grid()).getByRole("button", { name: "Gift box" }));

    expect(within(grid()).getByRole("button", { name: "Gift box" })).toHaveAttribute("aria-pressed", "true");
    expect(within(grid()).getByRole("button", { name: "Cube" })).toHaveAttribute("aria-pressed", "false");
    const info = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(info).getByRole("heading", { level: 2 })).toHaveTextContent("Gift box");
    expect(within(info).queryByText("Size")).toBeNull();
    expect(screen.getByRole("link", { name: /design it/i })).toHaveAttribute("href", "/design/new/gift-box");
  });

  it("starts a design on a template straight away on a double-click", async () => {
    const user = userEvent.setup();
    push.mockClear();
    render(<TemplatesPage />);

    await user.dblClick(within(grid()).getByRole("button", { name: "Little house" }));

    expect(within(grid()).getByRole("button", { name: "Little house" })).toHaveAttribute("aria-pressed", "true");
    expect(push).toHaveBeenCalledWith("/design/new/little-house");
  });

  it("lets the next step in the progress bar start a design on the selected template too", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    const progress = screen.getByRole("list", { name: "Progress" });
    expect(within(progress).getByRole("link", { name: /design/i })).toHaveAttribute("href", "/design/new/cube");
    expect(within(progress).queryByRole("link", { name: /print/i })).toBeNull();

    await user.click(within(grid()).getByRole("button", { name: "Pyramid" }));
    expect(within(progress).getByRole("link", { name: /design/i })).toHaveAttribute("href", "/design/new/pyramid");
  });

  it("shows the selected template folded, with a flat-to-folded slider", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    const folded = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(folded).getByRole("img", { name: "Cube, folded" })).toBeInTheDocument();
    expect(within(folded).getByRole("slider", { name: "Fold progress" })).toHaveValue("1");

    await user.click(within(grid()).getByRole("button", { name: "Pyramid" }));
    expect(within(folded).getByRole("img", { name: "Pyramid, folded" })).toBeInTheDocument();
  });

  it("hints that the folded shape can be turned until you turn it", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    const folded = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(folded).getByRole("img", { name: "Drag to turn" })).toBeInTheDocument();

    await user.pointer({ keys: "[MouseLeft]", target: within(folded).getByRole("img", { name: "Cube, folded" }) });

    expect(within(folded).queryByRole("img", { name: "Drag to turn" })).toBeNull();
  });

  it("has the logo linking home and the steps with Templates as the current one", () => {
    render(<TemplatesPage />);
    expect(screen.getByRole("link", { name: "foldie home" })).toHaveAttribute("href", "/");
    const steps = within(screen.getByRole("list", { name: "Progress" })).getAllByRole("listitem");
    expect(steps.map((s) => s.textContent)).toEqual(["1Templates", "2Design", "3Print"]);
    expect(steps[0]).toHaveAttribute("aria-current", "step");
  });
});
