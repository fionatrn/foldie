"use client";

import { useState } from "react";
import { text } from "@/components/appStyles";
import { openDesignFile, type OpenFailure } from "@/lib/designFile";
import { ICON_LINE } from "@/lib/line";

/** What to say where a design file can't be opened. */
const WHY: Record<OpenFailure, string> = {
  broken: "That file isn't a foldie design.",
  template: "That design is on a template this site doesn't know.",
  full: "There's no room left in this browser for that design.",
};

/**
 * A shelf tile, dashed as "New design" is, that opens a design file (see `openDesignFile`) as a new design,
 * and says so under it where the file can't be opened.
 */
export function OpenFileTile({ onOpened }: { onOpened: (id: string) => void }) {
  /** Why the design file last chosen could not be opened. */
  const [failed, setFailed] = useState<OpenFailure | null>(null);
  const open = async (file: File | undefined) => {
    if (!file) return;
    const opened = openDesignFile(await file.text());
    setFailed(opened.ok ? null : opened.why);
    if (opened.ok) onOpened(opened.id);
  };
  return (
    <label className="group block cursor-pointer text-center">
      <input
        type="file"
        accept=".json,application/json"
        aria-label="Open a design file"
        className="sr-only"
        onChange={(e) => {
          void open(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <span className="relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-[#FFFCFA] transition-colors duration-200 ease-out group-hover:border-dusk group-has-focus-visible:border-dusk">
        <span className="absolute inset-0 grid place-items-center text-ink-soft transition-colors group-hover:text-dusk">
          {/* A sheet with an arrow coming up out of it. */}
          <svg width={47} height={47} viewBox="0 0 22 22" aria-hidden fill="none" stroke="currentColor" strokeWidth={ICON_LINE} strokeLinecap="round" strokeLinejoin="round" className="h-auto w-[34%]">
            <path d="M6.5 9.5H5a1 1 0 0 0-1 1V18a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5a1 1 0 0 0-1-1h-1.5 M11 14V3.5 M7.5 7L11 3.5 14.5 7" vectorEffect="non-scaling-stroke" />
          </svg>
        </span>
      </span>
      <span className={`mt-2.5 block ${text}`}>Open file</span>
      {failed && (
        <span role="alert" className="mt-1 block text-[15px] leading-[20px] text-[#C9557A]">
          {WHY[failed]}
        </span>
      )}
    </label>
  );
}
