import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Warning } from "./Warning";

const motion = (reduce: boolean) =>
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduce && q.includes("reduce"), media: q }) as MediaQueryList);

function Bar({ start }: { start: boolean }) {
  const [open, setOpen] = useState(start);
  return (
    <>
      <button onClick={() => setOpen(true)}>Show</button>
      <Warning open={open} icon={<path d="M5 3l14 7" />} onClose={() => setOpen(false)}>
        Select a page
      </Warning>
    </>
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("warning", () => {
  it("comes in with the words and a cross", () => {
    motion(false);
    render(<Bar start />);
    expect(screen.getByRole("status")).toHaveTextContent("Select a page");
    expect(screen.getByRole("status").className).toContain("warning-in");
  });

  it("rolls back up when the cross is clicked, and is gone once the animation ends", async () => {
    motion(false);
    render(<Bar start />);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    const bar = screen.getByRole("status");
    expect(bar.className).toContain("warning-out");
    // jsdom has no AnimationEvent, so React listens for the prefixed name there.
    act(() => {
      fireEvent(bar, new Event("webkitAnimationEnd", { bubbles: true }));
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("comes back in when opened again, even while leaving", async () => {
    motion(false);
    render(<Bar start />);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await userEvent.click(screen.getByRole("button", { name: "Show" }));

    expect(screen.getByRole("status").className).toContain("warning-in");
  });

  it("goes at once with reduced motion", async () => {
    motion(true);
    render(<Bar start />);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows nothing while closed", () => {
    motion(false);
    render(<Bar start={false} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
