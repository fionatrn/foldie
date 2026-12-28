import { useRef, type MouseEvent, type PointerEvent } from "react";

/** Most time (ms) from one press to the next for the two to be a double-click. */
const DOUBLE_CLICK = 500;
/** Most distance (px) between the two presses. */
const NEAR = 24;

type Press = { at: number; x: number; y: number; target: EventTarget };

/**
 * Makes a double-click that picks a page do what one click does. The first click turns the page upright, so the
 * second lands on whatever has moved under the pointer by then: it is kept from the views, which would take it
 * for a click on another page or a drag of a text, and stop the turn halfway.
 *
 * `guard` goes on the element around the views. `settle` is called when a click picks a page; `then` is what
 * the second click does in place of its own, if anything.
 */
export function useDoubleClick() {
  const press = useRef<Press | null>(null);
  /** The press that picked a page, waiting for a second one. */
  const first = useRef<{ press: Press; then?: () => void } | null>(null);
  /** The click going on is the second of a double-click. */
  const second = useRef(false);

  const settle = (then?: () => void) => {
    if (press.current) first.current = { press: press.current, then };
  };

  const guard = {
    onPointerDownCapture: (e: PointerEvent) => {
      const f = first.current?.press;
      second.current = !!f && e.timeStamp - f.at < DOUBLE_CLICK && Math.hypot(e.clientX - f.x, e.clientY - f.y) < NEAR;
      if (second.current) return e.stopPropagation();
      first.current = null;
      press.current = { at: e.timeStamp, x: e.clientX, y: e.clientY, target: e.target };
    },
    onClickCapture: (e: MouseEvent) => {
      if (!second.current) return;
      e.stopPropagation();
      const then = first.current?.then;
      if (first.current) first.current.then = undefined;
      then?.();
    },
    onDoubleClickCapture: (e: MouseEvent) => {
      if (second.current) e.stopPropagation();
    },
  };

  /** What the press going on landed on. */
  const pressedOn = () => press.current?.target ?? null;

  return { guard, settle, pressedOn };
}
