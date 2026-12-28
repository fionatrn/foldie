import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { exampleDesign, getTemplate } from "@/lib/templates";
import { FoldedSvg } from "./FoldedSvg";

afterEach(cleanup);

const dispenser = getTemplate("ticket-dispenser")!;

it("shows the tickets hanging out of the machine with what is on their strip, and a click on one picks the strip", async () => {
  const onSelect = vi.fn();
  const { container } = render(<FoldedSvg net={dispenser} design={exampleDesign("ticket-dispenser")} idPrefix="f" onSelect={onSelect} />);
  const sides = [...container.querySelectorAll('[data-side^="tickets-"]')];
  expect(sides).toHaveLength(2);
  for (const side of sides) expect(side.textContent).toContain("Surprise gift");
  // Only that stretch of the strip shows: its picture is cut to the ticket.
  for (const side of sides) expect(side.querySelector('[style*="clip-path"]')).not.toBeNull();
  await userEvent.click(sides[1].querySelector("g.cursor-pointer")!);
  expect(onSelect.mock.calls[0][0]).toBe("tickets-1");
});

it("measures the machine alone, not the tickets hanging out of it", () => {
  const { container } = render(<FoldedSvg net={dispenser} design={{}} idPrefix="f" yaw={-80} measure={1} />);
  expect(container.querySelector('[data-axis="depth"] text')?.textContent).toBe("5 cm");
});
