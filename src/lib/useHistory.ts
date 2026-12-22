import { useRef, useState } from "react";

/** Steps kept to undo; the oldest go first. */
const MAX_UNDO = 100;

/** A value, plain data, whose changes can be undone and brought back. */
export function useHistory<T>(start: () => T) {
  const [value, setValue] = useState(start);
  /** The value as it is now, ahead of the next render: two quick changes build on each other. */
  const now = useRef(value);
  /** Values to go back to, oldest first, and ones undone that can come back, next last. */
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);
  /** The run of changes the last one belonged to, if any (a drag, a number being typed). */
  const run = useRef<string | null>(null);

  const keep = (next: T) => {
    now.current = next;
    setValue(next);
  };
  /**
   * Changes the value, as one step to undo; changes in the same `group` one after another make a single step together.
   * What comes out as it was is no step.
   */
  const change = (make: (was: T) => T, group?: string) => {
    const next = make(now.current);
    if (JSON.stringify(next) === JSON.stringify(now.current)) return;
    if (!group || group !== run.current) past.current = [...past.current.slice(1 - MAX_UNDO), now.current];
    run.current = group ?? null;
    future.current = [];
    keep(next);
  };
  /** Goes to the newest of `from`, the value as it is now put on `onto`. */
  const step = (from: React.RefObject<T[]>, onto: React.RefObject<T[]>): T | null => {
    const to = from.current.at(-1);
    if (to === undefined) return null;
    from.current = from.current.slice(0, -1);
    onto.current = [...onto.current, now.current];
    run.current = null;
    keep(to);
    return to;
  };
  /** Goes one step back; hands back the value it went to, or null with nothing to undo. */
  const undo = () => step(past, future);
  /** Brings back the step undone last; hands back the value it went to, or null with nothing to redo. */
  const redo = () => step(future, past);

  return { value, change, undo, redo };
}
