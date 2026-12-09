import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import TemplatesPage from "./page";

const push = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => "/templates", useRouter: () => ({ push }) }));

const grid = () => screen.getByRole("region", { name: "Pick a template to fold" });

describe("templates page", () => {
  it("offers Create your own and the five templates, in Figma order", () => {
    render(<TemplatesPage />);
    expect(within(grid()).getByRole("link", { name: /create your own/i })).toHaveAttribute("href", "/templates/new");
    const choices = within(grid()).getAllByRole("button");
    const names = ["Cube", "Gift box", "Little house", "Pyramid", "Tent card"];
    expect(choices).toHaveLength(names.length);
    names.forEach((name, i) => expect(choices[i]).toHaveAccessibleName(name));
  });

  it("starts with the cube selected and describes it on the left", () => {
    render(<TemplatesPage />);
    expect(within(grid()).getByRole("button", { name: "Cube" })).toHaveAttribute("aria-pressed", "true");
    const info = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(grid()).getByRole("heading", { level: 1 })).toHaveTextContent("Pick a template to fold");
    expect(within(info).getByRole("heading", { level: 2 })).toHaveTextContent("Cube");
    expect(info).toHaveTextContent("Six equal squares. The classic photo cube.");
    expect(within(info).getByText("Pages").nextSibling).toHaveTextContent("6");
    expect(within(info).getByText("Size").nextSibling).toHaveTextContent("50 × 50 × 50 mm");
    expect(within(info).getByText("Glue tabs").nextSibling).toHaveTextContent("7");
  });

  it("selects another template on click and crafts that one", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    expect(screen.getByRole("link", { name: /craft it/i })).toHaveAttribute("href", "/craft/cube");

    await user.click(within(grid()).getByRole("button", { name: "Gift box" }));

    expect(within(grid()).getByRole("button", { name: "Gift box" })).toHaveAttribute("aria-pressed", "true");
    expect(within(grid()).getByRole("button", { name: "Cube" })).toHaveAttribute("aria-pressed", "false");
    const info = screen.getByRole("complementary", { name: "Selected template" });
    expect(within(info).getByRole("heading", { level: 2 })).toHaveTextContent("Gift box");
    expect(within(info).getByText("Size").nextSibling).toHaveTextContent("70 × 45 × 30 mm");
    expect(screen.getByRole("link", { name: /craft it/i })).toHaveAttribute("href", "/craft/gift-box");
  });

  it("crafts a template straight away on a double-click", async () => {
    const user = userEvent.setup();
    push.mockClear();
    render(<TemplatesPage />);

    await user.dblClick(within(grid()).getByRole("button", { name: "Little house" }));

    expect(within(grid()).getByRole("button", { name: "Little house" })).toHaveAttribute("aria-pressed", "true");
    expect(push).toHaveBeenCalledWith("/craft/little-house");
  });

  it("lets the next step in the progress bar craft the selected template too", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    const progress = screen.getByRole("list", { name: "Progress" });
    expect(within(progress).getByRole("link", { name: /craft/i })).toHaveAttribute("href", "/craft/cube");
    expect(within(progress).queryByRole("link", { name: /save & export/i })).toBeNull();

    await user.click(within(grid()).getByRole("button", { name: "Pyramid" }));
    expect(within(progress).getByRole("link", { name: /craft/i })).toHaveAttribute("href", "/craft/pyramid");
  });

  it("shows the selected template folded, with a flat-to-folded slider", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    const folded = screen.getByRole("region", { name: "Folded" });
    expect(within(folded).getByRole("img", { name: "Cube, folded" })).toBeInTheDocument();
    expect(within(folded).getByRole("slider", { name: "Fold progress" })).toHaveValue("1");

    await user.click(within(grid()).getByRole("button", { name: "Pyramid" }));
    expect(within(folded).getByRole("img", { name: "Pyramid, folded" })).toBeInTheDocument();
  });

  it("hints that the folded shape can be turned until you turn it", async () => {
    const user = userEvent.setup();
    render(<TemplatesPage />);
    const folded = screen.getByRole("region", { name: "Folded" });
    expect(within(folded).getByRole("img", { name: "Drag to turn" })).toBeInTheDocument();

    await user.pointer({ keys: "[MouseLeft]", target: within(folded).getByRole("img", { name: "Cube, folded" }) });

    expect(within(folded).queryByRole("img", { name: "Drag to turn" })).toBeNull();
  });

  it("has the logo linking home and the steps with Templates as the current one", () => {
    render(<TemplatesPage />);
    expect(screen.getByRole("link", { name: "foldie home" })).toHaveAttribute("href", "/");
    const steps = within(screen.getByRole("list", { name: "Progress" })).getAllByRole("listitem");
    expect(steps.map((s) => s.textContent)).toEqual(["1Templates", "2Craft", "3Save & export"]);
    expect(steps[0]).toHaveAttribute("aria-current", "step");
  });
});
