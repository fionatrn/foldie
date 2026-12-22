"use client";

import { useEffect, useRef, useState } from "react";
import { panel } from "@/components/appStyles";
import { TechniqueIcon, type TechniqueIconName } from "@/components/TechniqueIcon";
import { iconStroke } from "@/lib/line";
import type { CartonStyle } from "@/lib/cartons";

/** What can be added: a single page, or a whole object. */
export type Addition = "page" | CartonStyle;

const TILES: { kind: Addition; name: string; icon: TechniqueIconName | null }[] = [
  { kind: "page", name: "Page", icon: "blankPage" },
  { kind: "cube", name: "Cube", icon: null },
  { kind: "tuck", name: "Tuck box", icon: "tuckFlapBox" },
  { kind: "tuck-notch", name: "Tuck notch box", icon: "tuckFlapNotchBox" },
  { kind: "snap", name: "Snap-lock box", icon: "snapLockBox" },
  { kind: "gable", name: "Gable box", icon: "gableBox" },
  { kind: "mailer", name: "Mailer box", icon: "mailerBox" },
];

/** A cube, drawn by hand like the rubber beside it; `fit`: filling its square. */
function Cube({ size, fit = false }: { size: number; fit?: boolean }) {
  return (
    <svg width={size} height={size} viewBox={fit ? "4.4 4.8 23.2 23.2" : "0 0 32 32"} fill="none" stroke="currentColor" strokeWidth={iconStroke(size, fit ? 23.2 : 32)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M16 5.4C19.6 7.2 23.1 9 26.6 10.8C26.5 14.6 26.7 18.4 26.6 22.1C23.1 23.9 19.6 25.6 16 27.4C12.5 25.7 8.9 23.9 5.4 22.1C5.5 18.4 5.3 14.6 5.4 10.8C8.9 9 12.5 7.2 16 5.4Z" />
      <path d="M5.4 10.8C8.9 12.6 12.5 14.4 16 16.2C19.6 14.4 23.1 12.6 26.6 10.8M16 16.2C15.9 19.9 16.1 23.7 16 27.4" />
    </svg>
  );
}

/** The cube button and the tiles it opens: over the buttons on a wide screen, left of them on a phone or tablet. */
export function AddMenu({ className, onAdd }: { className: string; onAdd: (kind: Addition) => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const tiles = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!button.current?.contains(e.target as Node) && !tiles.current?.contains(e.target as Node)) setOpen(false);
    };
    // Escape closes the menu and nothing else.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);
  return (
    <>
      <button ref={button} type="button" aria-label="Add" data-tip={open ? undefined : "Add"} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${className} ${open ? "bg-[#E7EDF3] text-dusk" : ""}`}>
        <Cube size={30} />
      </button>
      {open && (
        <div
          ref={tiles}
          role="group"
          aria-label="Objects"
          className={`${panel} absolute bottom-full right-0 z-30 mb-3 grid w-max origin-bottom-right grid-cols-4 gap-1 p-3 motion-safe:animate-[pop_160ms_ease-out] max-lg:bottom-auto max-lg:right-full max-lg:top-0 max-lg:mb-0 max-lg:mr-2 max-lg:origin-top-right max-sm:grid-cols-3 max-sm:p-2`}
        >
          {TILES.map(({ kind, name, icon }) => (
            <button
              key={kind}
              type="button"
              onClick={() => {
                setOpen(false);
                onAdd(kind);
              }}
              className="flex h-[104px] w-[108px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] text-[15px] leading-[18px] text-ink transition-colors [--icon-ground:#fff] hover:bg-[#E7EDF3] hover:text-dusk hover:[--icon-ground:#E7EDF3] max-sm:h-[84px] max-sm:w-[92px] max-sm:gap-1 max-sm:text-[13px] whitespace-nowrap [&_svg]:shrink-0 max-sm:[&_svg]:size-12!"
            >
              {icon ? <TechniqueIcon name={icon} size={64} fit /> : <Cube size={64} fit />}
              {name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
