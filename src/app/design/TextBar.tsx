"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { panel, text } from "@/components/appStyles";
import { FONTS, fontOf, TEXT_ALIGNS, type FaceElement, type Swatch, type TextLook } from "@/lib/design";
import { iconStroke } from "@/lib/line";
import { ColourRow } from "./ColourRow";
import { AUTO_INK } from "./SwatchButton";

/** Off: ink, tinted on hover. On: filled in dusk. Round and as large as the view buttons in the bar along the bottom. */
export const toggle = (on: boolean) =>
  `grid size-[42px] shrink-0 place-items-center rounded-full transition-colors sm:max-lg:size-[38px] max-sm:size-7 ${
    on ? "bg-dusk text-white" : "text-ink hover:bg-[#E7EDF3] hover:text-dusk"
  }`;

const popover = `${panel} absolute left-0 top-full z-20 mt-2 p-3.5 ${text} motion-safe:animate-[pop_160ms_ease-out] origin-top-left`;

/**
 * How large the bar's icons show, in px. They are drawn on a 22 grid about 13 across, so at this
 * size they come out as large as the view buttons' icons in the bar along the bottom.
 */
const ICON = 27;

export function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width={ICON} height={ICON} className="max-sm:size-5" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={iconStroke(ICON, 22)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const ALIGN_ICON = {
  left: <path d="M4 6h14M4 10h9M4 14h14M4 18h9" />,
  center: <path d="M4 6h14M6.5 10h9M4 14h14M6.5 18h9" />,
  right: <path d="M4 6h14M9 10h9M4 14h14M9 18h9" />,
};
const ALIGN_NAME = { left: "Left", center: "Centre", right: "Right" };

export function Divider() {
  return <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-ink-soft/25 max-sm:mx-px max-sm:h-5" />;
}

/** The bar's own look, floating over the stage: a white pill as tall as the view bar along the bottom. */
export const barShell = `${panel} pointer-events-auto flex w-max max-w-full items-center justify-center gap-0.5 min-h-[58px] rounded-[29px] px-3 py-1.5 sm:max-lg:min-h-[50px] sm:max-lg:py-1.5 max-sm:min-h-[38px] max-sm:gap-0 max-sm:px-1.5 max-sm:py-[5px] motion-safe:animate-[pop_160ms_ease-out]`;

/**
 * What the picked text can be set in, floating over the stage while a text is
 * picked: font, ink, bold, italic, underline, alignment, then copy, paste, duplicate and bin.
 * A picked sticker gets the same bar with its ink and the rest; a text sticker its font too.
 * A picked photo gets copy, paste and bin alone; a page with nothing picked, once something
 * is copied, paste alone. Each of those shows only when it is passed.
 * Pressing it never takes focus, so a text being written stays in its field; only the fields of a
 * colour being mixed do.
 */
export function TextBar({
  el,
  photo = false,
  swatches,
  onMix,
  onStyle,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
}: {
  /** The picked text or sticker; none for the photo or the page. */
  el: FaceElement | null;
  /** The page's photo is the picked thing. */
  photo?: boolean;
  swatches: Swatch[];
  /** Keeps a newly mixed colour with the saved ones. */
  onMix: (hex: string) => void;
  onStyle: (patch: TextLook) => void;
  onCopy?: () => void;
  onPaste?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
}) {
  const [open, setOpen] = useState<"font" | "ink" | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // A press outside or Escape closes the open list; Escape goes no further, so the text stays picked.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      setOpen(null);
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const what = !el ? (photo ? "Photo" : "Page") : el.kind === "text" ? "Text" : el.kind === "label" ? "Text sticker" : "Sticker";
  const edit = (
    <>
      {onCopy && (
        <button type="button" aria-label="Copy" data-tip="Copy" onClick={onCopy} className={toggle(false)}>
          <Icon>
            <rect x="7.5" y="7.5" width="10" height="10" rx="2" />
            <path d="M14.5 4.5h-8a2 2 0 0 0-2 2v8" />
          </Icon>
        </button>
      )}
      {onPaste && (
        <button type="button" aria-label="Paste" data-tip="Paste" onClick={onPaste} className={toggle(false)}>
          <Icon>
            <path d="M8 5H6.5a2 2 0 0 0-2 2v9.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H14" />
            <rect x="8" y="3.5" width="6" height="3" rx="1.2" />
          </Icon>
        </button>
      )}
      {onDuplicate && (
        <button type="button" aria-label="Duplicate" data-tip="Duplicate" onClick={onDuplicate} className={toggle(false)}>
          <Icon>
            <rect x="4.5" y="4.5" width="13" height="13" rx="2.5" />
            <path d="M11 8v6M8 11h6" />
          </Icon>
        </button>
      )}
      {onDelete && (
        <button type="button" aria-label="Delete" data-tip="Delete" onClick={onDelete} className={toggle(false)}>
          <Icon>
            <path d="M4.5 6.5h13M9 6.5V4.5h4v2M6.5 6.5l.8 11h7.4l.8-11" />
          </Icon>
        </button>
      )}
    </>
  );
  if (!el) {
    return (
      <div
        role="toolbar"
        aria-label={what}
        onMouseDown={(e) => e.preventDefault()}
        className={`${panel} pointer-events-auto flex w-max max-w-full items-center justify-center gap-0.5 min-h-[58px] rounded-[29px] px-3 py-1.5 sm:max-lg:min-h-[50px] sm:max-lg:py-1.5 max-sm:min-h-[38px] max-sm:gap-0 max-sm:px-1.5 max-sm:py-[5px] lg:max-w-[calc(100vw-576px)] motion-safe:animate-[pop_160ms_ease-out]`}
      >
        {edit}
      </div>
    );
  }

  const isText = el.kind === "text";
  const font = fontOf(el.kind === "sticker" ? {} : el);
  const align = (isText && el.align) || "center";
  const nextAlign = TEXT_ALIGNS[(TEXT_ALIGNS.indexOf(align) + 1) % TEXT_ALIGNS.length];
  const pick = (patch: TextLook) => {
    onStyle(patch);
    setOpen(null);
  };

  return (
    <div
      ref={root}
      role="toolbar"
      aria-label={what}
      onMouseDown={(e) => e.target instanceof HTMLInputElement || e.preventDefault()}
      className={`${panel} pointer-events-auto flex w-max max-w-full flex-wrap items-center justify-center gap-0.5 min-h-[58px] rounded-[29px] px-3 py-1.5 sm:max-lg:min-h-[50px] sm:max-lg:py-1.5 max-sm:min-h-[38px] max-sm:gap-0 max-sm:px-1.5 max-sm:py-[5px] lg:max-w-[calc(100vw-576px)] motion-safe:animate-[pop_160ms_ease-out]`}
    >
      {el.kind !== "sticker" && (
      <div className="relative">
        <button
          type="button"
          aria-label="Font"
          data-tip="Font"
          aria-haspopup="true"
          aria-expanded={open === "font"}
          onClick={() => setOpen(open === "font" ? null : "font")}
          className={`flex h-[42px] items-center gap-1.5 rounded-full px-4 sm:max-lg:h-[38px] max-sm:h-7 max-sm:gap-0.5 max-sm:px-2 ${text} transition-colors ${
            open === "font" ? "bg-[#E7EDF3] text-dusk" : "text-ink hover:bg-[#E7EDF3] hover:text-dusk"
          }`}
        >
          <span style={{ fontFamily: font.family }}>{font.name}</span>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" strokeWidth={iconStroke(14, 16)} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open === "font" && (
          <div role="group" aria-label="Fonts" className={`${popover} grid w-max grid-cols-3 gap-3`}>
            {FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={font.id === f.id}
                onClick={() => pick({ font: f.id })}
                className="group block w-[76px] text-center"
              >
                <span
                  aria-hidden
                  className={`grid h-[56px] place-items-center rounded-[12px] border-[length:var(--line)] bg-[#FFFCFA] text-[26px] leading-none transition-[scale,border-color] group-hover:scale-110 ${
                    font.id === f.id ? "border-dusk" : "border-ink-soft/25"
                  }`}
                  style={{ fontFamily: f.family }}
                >
                  Aa
                </span>
                <span className="mt-1.5 block">{f.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      <div className="relative">
        <button
          type="button"
          aria-label={`${what} colour`}
          data-tip={`${what} colour`}
          aria-haspopup="true"
          aria-expanded={open === "ink"}
          onClick={() => setOpen(open === "ink" ? null : "ink")}
          className={`${toggle(false)} ${open === "ink" ? "bg-[#E7EDF3]" : ""}`}
        >
          <span
            className={`block size-6 max-sm:size-5 rounded-full border-[length:var(--line)] border-ink-soft/30 ${el.color ? "" : AUTO_INK}`}
            style={el.color ? { background: el.color } : undefined}
          />
        </button>
        {open === "ink" && (
          <div className={`${popover} w-[248px]`}>
            <ColourRow
              label={`${what} colours`}
              swatches={swatches}
              value={el.color}
              onPick={(color) => pick({ color })}
              onMix={onMix}
              nameOf={(s) => `${s.name} ink`}
              lead={
                <button
                  type="button"
                  aria-label="Ink that suits the page"
                  data-tip="Ink that suits the page"
                  aria-pressed={!el.color}
                  onClick={() => pick({ color: undefined })}
                  className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-ink-soft/30 ${AUTO_INK} outline-offset-2 transition-transform hover:scale-110 ${
                    !el.color ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
                  }`}
                />
              }
            />
          </div>
        )}
      </div>

      {isText && (
        <>
      <Divider />
      <button type="button" aria-label="Bold" data-tip="Bold" aria-pressed={!!el.bold} onClick={() => onStyle({ bold: !el.bold })} className={toggle(!!el.bold)}>
        <Icon>
          <path d="M7 4.5h4.5a3 3 0 0 1 0 6H7zM7 10.5h5.5a3.5 3.5 0 0 1 0 7H7z" strokeWidth={iconStroke(ICON, 22) * 1.3} />
        </Icon>
      </button>
      <button type="button" aria-label="Italic" data-tip="Italic" aria-pressed={!!el.italic} onClick={() => onStyle({ italic: !el.italic })} className={toggle(!!el.italic)}>
        <Icon>
          <path d="M10 4.5h6M6 17.5h6M13 4.5l-4 13" />
        </Icon>
      </button>
      <button
        type="button"
        aria-label="Underline"
        data-tip="Underline"
        aria-pressed={!!el.underline}
        onClick={() => onStyle({ underline: !el.underline })}
        className={toggle(!!el.underline)}
      >
        <Icon>
          <path d="M7 4.5v6a4 4 0 0 0 8 0v-6M5.5 18.5h11" />
        </Icon>
      </button>

      <Divider />
      <button
        type="button"
        aria-label={`Align: ${ALIGN_NAME[align]}`}
        data-tip={`Align ${ALIGN_NAME[nextAlign].toLowerCase()}`}
        onClick={() => onStyle({ align: nextAlign === "center" ? undefined : nextAlign })}
        className={toggle(false)}
      >
        <Icon>{ALIGN_ICON[align]}</Icon>
      </button>
        </>
      )}

      <Divider />
      {edit}
    </div>
  );
}
