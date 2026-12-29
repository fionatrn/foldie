import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BLANK_FACE } from "@/lib/design";
import { loadDesigns, storeDesign } from "@/lib/designs";
import { getSaved, SAVED_KEY, savedToTemplate } from "@/lib/finish";
import { cubeCustomNet } from "@/lib/templates";
import TemplatesPage from "./page";

const push = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => "/templates", useRouter: () => ({ push }) }));

const grid = () => screen.getByRole("region", { name: "Pick a template to fold" });

const card = () => screen.getByRole("complementary", { name: "Selected template" });
/** The small card of a template on the shelf, its buttons with it. */
const smallCard = (name: string) => within(within(screen.getByRole("tabpanel")).getByRole("button", { name }).closest("li")!);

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

  it("shows the templates on the first shelf, in the order Fiona gave them, the newest three last", () => {
    render(<TemplatesPage />);
    expect(screen.getByRole("tab", { name: "Templates" })).toHaveAttribute("aria-selected", "true");
    const choices = within(screen.getByRole("tabpanel")).getAllByRole("button").filter((b) => b.hasAttribute("aria-pressed"));
    const names = ["Cosmetic box", "Photo booth", "Shop box", "Ticket dispenser", "Blind box", "ATM", "Cake box", "Heart box", "Display box", "Cake slice", "Milk carton", "Gingerbread house", "Classic box", "Mailer box", "Snaplock box", "Card deck"];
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
    const edit = smallCard("Mine 1").getByRole("link", { name: "Edit Mine 1" });
    expect(edit).toHaveAttribute("href", "/templates/new");
    await user.click(edit);
    expect(JSON.parse(localStorage.getItem("foldie:custom-net") ?? "{}")).toMatchObject({ id: "t1", name: "Mine 1" });
  });

  it("opens a copy of one of our templates in the editor from its change button, a new one of the user's own", async () => {
    const user = userEvent.setup();
    saveMine(1);
    render(<TemplatesPage />);
    const change = smallCard("Classic box").getByRole("link", { name: "Change template: Classic box" });
    expect(change).toHaveAttribute("href", "/templates/new");
    await user.click(change);
    const open = JSON.parse(localStorage.getItem("foldie:custom-net")!);
    expect(open.name).toBe("My Classic box");
    expect(open.id).toBeUndefined();
    expect(JSON.parse(localStorage.getItem(SAVED_KEY)!)).toHaveLength(1);
  });

  it("changes the selected template from its card on the right too, left of the download", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    await user.click(within(grid()).getByRole("button", { name: "Classic box" }));
    const change = within(card()).getByRole("link", { name: "Change template: Classic box" });
    const download = within(card()).getByRole("button", { name: "Download Classic box" });
    expect(change.compareDocumentPosition(download)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(card()).queryByRole("button", { name: "Delete Classic box" })).toBeNull();
    await user.click(change);
    expect(JSON.parse(localStorage.getItem("foldie:custom-net")!).name).toBe("My Classic box");
  });

  it("edits and deletes the user's own template from its card on the right", async () => {
    const user = userEvent.setup();
    saveMine(2);
    render(<TemplatesPage />);
    await user.click(screen.getByRole("tab", { name: "Your templates" }));
    await user.click(within(grid()).getByRole("button", { name: "Mine 1" }));
    await user.click(within(card()).getByRole("link", { name: "Edit Mine 1" }));
    expect(JSON.parse(localStorage.getItem("foldie:custom-net")!)).toMatchObject({ id: "t1" });
    await user.click(within(card()).getByRole("button", { name: "Delete Mine 1" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    expect(JSON.parse(localStorage.getItem(SAVED_KEY)!).map((t: { id: string }) => t.id)).toEqual(["t0"]);
  });

  it("keeps the template picked when another one is deleted from its small card", async () => {
    const user = userEvent.setup();
    saveMine(2);
    render(<TemplatesPage />);
    await user.click(screen.getByRole("tab", { name: "Your templates" }));
    await user.click(within(grid()).getByRole("button", { name: "Mine 0" }));
    await user.click(smallCard("Mine 1").getByRole("button", { name: "Delete Mine 1" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    expect(within(card()).getByRole("heading", { level: 2 })).toHaveTextContent("Mine 0");
  });

  it("shows the designs on the selected template, each opening where it was left", () => {
    storeDesign("a", "cosmetic-box", {});
    storeDesign("b", "cosmetic-box", {});
    storeDesign("c", "pyramid", {});
    render(<TemplatesPage />);
    const info = screen.getByRole("complementary", { name: "Selected template" });
    const mine = within(within(info).getByRole("region", { name: "Your designs" })).getAllByRole("link");
    expect(mine.map((l) => l.getAttribute("href"))).toEqual(["/design/b", "/design/a"]);
    expect(screen.getByRole("link", { name: /new design/i })).toHaveAttribute("href", "/design/new/cosmetic-box");
    expect(screen.getByRole("link", { name: "All designs" })).toHaveAttribute("href", "/designs");
  });

  it("shows the user's own template blank, whatever has been designed on it", async () => {
    const user = userEvent.setup();
    saveMine(1);
    const { id: page } = savedToTemplate(getSaved("t0")!).faces[0];
    storeDesign("a", "my-t0", { [page]: { ...BLANK_FACE, fill: "#12ab34" } });
    render(<TemplatesPage />);
    await user.click(screen.getByRole("tab", { name: "Your templates" }));
    await user.click(within(grid()).getByRole("button", { name: "Mine 0" }));

    const mine = within(screen.getByRole("complementary", { name: "Selected template" })).getByRole("region", { name: "Your designs" });
    expect(mine.innerHTML).toContain("#12ab34");
    expect(document.body.innerHTML.replace(mine.innerHTML, "")).not.toContain("#12ab34");
  });

  it("deletes one of the user's templates, its designs with it, once asked", async () => {
    const user = userEvent.setup();
    saveMine(2);
    storeDesign("a", "my-t1", {});
    storeDesign("b", "cube", {});
    render(<TemplatesPage />);
    await user.click(screen.getByRole("tab", { name: "Your templates" }));

    await user.click(smallCard("Mine 1").getByRole("button", { name: "Delete Mine 1" }));
    const ask = screen.getByRole("alertdialog", { name: "Delete Mine 1?" });
    expect(ask).toHaveTextContent("Its design goes with it.");
    await user.click(within(ask).getByRole("button", { name: "Keep it" }));
    expect(JSON.parse(localStorage.getItem(SAVED_KEY)!)).toHaveLength(2);

    await user.click(smallCard("Mine 1").getByRole("button", { name: "Delete Mine 1" }));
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

  it("starts with the first template selected and describes it on the left", () => {
    render(<TemplatesPage />);
    expect(within(grid()).getByRole("button", { name: "Cosmetic box" })).toHaveAttribute("aria-pressed", "true");
    const info = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(grid()).getByRole("heading", { level: 1 })).toHaveTextContent("Pick a template to fold");
    expect(within(info).getByRole("heading", { level: 2 })).toHaveTextContent("Cosmetic box");
    expect(info).toHaveTextContent("A slim carton with a thumb notch to open it by.");
    expect(within(info).getByText("Pages").nextSibling).toHaveTextContent("6");
    expect(within(info).getByText("Glue tabs").nextSibling).toHaveTextContent("1");
  });

  it("counts a box's glue tabs apart from its other flaps", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    await user.click(within(grid()).getByRole("button", { name: "Classic box" }));
    const info = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(info).getByText("Glue tabs").nextSibling).toHaveTextContent("1");
    expect(within(info).getByText("Flaps").nextSibling).toHaveTextContent("6");
  });

  it("selects another template on click and designs on that one", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    expect(screen.getByRole("link", { name: /design it/i })).toHaveAttribute("href", "/design/new/cosmetic-box");

    await user.click(within(grid()).getByRole("button", { name: "Classic box" }));

    expect(within(grid()).getByRole("button", { name: "Classic box" })).toHaveAttribute("aria-pressed", "true");
    expect(within(grid()).getByRole("button", { name: "Cosmetic box" })).toHaveAttribute("aria-pressed", "false");
    const info = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(info).getByRole("heading", { level: 2 })).toHaveTextContent("Classic box");
    expect(within(info).queryByText("Size")).toBeNull();
    expect(screen.getByRole("link", { name: /design it/i })).toHaveAttribute("href", "/design/new/tea-box");
  });

  it("starts a design on a template straight away on a double-click", async () => {
    const user = userEvent.setup();
    push.mockClear();
    render(<TemplatesPage />);

    await user.dblClick(within(grid()).getByRole("button", { name: "Gingerbread house" }));

    expect(within(grid()).getByRole("button", { name: "Gingerbread house" })).toHaveAttribute("aria-pressed", "true");
    expect(push).toHaveBeenCalledWith("/design/new/little-house");
  });

  it("lets the next step in the progress bar start a design on the selected template too", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    const progress = screen.getByRole("list", { name: "Progress" });
    expect(within(progress).getByRole("link", { name: /design/i })).toHaveAttribute("href", "/design/new/cosmetic-box");
    expect(within(progress).queryByRole("link", { name: /print/i })).toBeNull();

    await user.click(within(grid()).getByRole("button", { name: "Heart box" }));
    expect(within(progress).getByRole("link", { name: /design/i })).toHaveAttribute("href", "/design/new/heart-box");
  });

  it("shows the selected template folded, with a flat-to-folded slider", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    const folded = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(folded).getByRole("img", { name: "Cosmetic box, folded" })).toBeInTheDocument();
    expect(within(folded).getByRole("slider", { name: "Fold progress" })).toHaveValue("1");

    await user.click(within(grid()).getByRole("button", { name: "Heart box" }));
    expect(within(folded).getByRole("img", { name: "Heart box, folded" })).toBeInTheDocument();
  });

  it("hints that the folded shape can be turned until you turn it", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    const folded = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(folded).getByRole("img", { name: "Drag to turn" })).toBeInTheDocument();

    await user.pointer({ keys: "[MouseLeft]", target: within(folded).getByRole("img", { name: "Cosmetic box, folded" }) });

    expect(within(folded).queryByRole("img", { name: "Drag to turn" })).toBeNull();
  });

  it("has the logo linking home and the steps with Templates as the current one", () => {
    render(<TemplatesPage />);
    expect(screen.getByRole("link", { name: "foldie home" })).toHaveAttribute("href", "/");
    const steps = within(screen.getByRole("list", { name: "Progress" })).getAllByRole("listitem");
    expect(steps.map((s) => s.textContent)).toEqual(["1Templates", "2Design", "3Print"]);
    expect(steps[0]).toHaveAttribute("aria-current", "step");
  });

  it("downloads the selected template as a file, ours and the user's own alike", async () => {
    const user = userEvent.setup();
    saveMine(1);
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const names: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    render(<TemplatesPage />);
    await user.click(within(card()).getByRole("button", { name: "Download Cosmetic box" }));
    await user.click(screen.getByRole("tab", { name: "Your templates" }));
    await user.click(within(screen.getByRole("tabpanel")).getByRole("button", { name: "Mine 0" }));
    await user.click(within(card()).getByRole("button", { name: "Download Mine 0" }));
    await user.click(smallCard("Mine 0").getByRole("button", { name: "Download Mine 0" }));
    click.mockRestore();
    expect(names).toEqual(["Cosmetic box.foldie.json", "Mine 0.foldie.json", "Mine 0.foldie.json"]);
  });

  it("opens a design file on Your templates too: its template comes onto the shelf, picked, the design on it", async () => {
    const user = userEvent.setup();
    const own = { id: "t9", net: { ...cubeCustomNet(), id: "t9", name: "Lantern" }, tabs: [], sides: {}, windows: [], lines: [], profiles: [], saved: 1 };
    const file = JSON.stringify({ foldie: "design", version: 1, template: "my-t9", pages: {}, own });
    render(<TemplatesPage />);
    await user.click(screen.getByRole("tab", { name: "Your templates" }));
    await user.upload(within(screen.getByRole("tabpanel")).getByLabelText("Open a design file"), new File([file], "lantern.foldie.json", { type: "application/json" }));
    expect(await within(screen.getByRole("tabpanel")).findByRole("button", { name: "Lantern" })).toHaveAttribute("aria-pressed", "true");
    expect(loadDesigns().map((d) => d.template)).toEqual(["my-t9"]);
  });
});
