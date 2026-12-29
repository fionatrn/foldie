"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { deleteHover, panel, text } from "@/components/appStyles";
import { FONTS, fontOf, hasWords, labelLine, shapeLine, TEXT_ALIGNS, type ElementStyle, type FaceElement, type PhotoElement, type Swatch } from "@/lib/design";
import { maxRadius, SHAPE_LINE_MAX, SHAPE_LINE_MIN, shapeOf } from "@/lib/shapes";
import { iconStroke } from "@/lib/line";
import { hasLines, lineOf } from "@/lib/stickers";
import { ColourRow } from "./ColourRow";
import { AUTO_INK } from "./SwatchButton";

/** Off: ink, tinted on hover. On: filled in dusk. Round and as large as the view buttons in the bar along the bottom. */
export const toggle = (on: boolean) =>
  `grid size-[34px] shrink-0 place-items-center rounded-full transition-colors max-sm:size-7 ${
    on ? "bg-dusk text-white" : "text-ink hover:bg-[#E7EDF3] hover:text-dusk"
  }`;

/** Words set in font `f`, moved so its letters, not its line, sit in the middle. */
const centred = (f: (typeof FONTS)[number]) => ({ fontFamily: f.family, transform: `translateY(${f.drop}em)` });
const popover = `${panel} absolute left-0 top-full z-20 mt-2 p-3.5 ${text} motion-safe:animate-[pop_160ms_ease-out] origin-top-left`;

/**
 * How large the bar's icons show, in px. They are drawn on a 22 grid about 13 across, so at this
 * size they come out as large as the view buttons' icons in the bar along the bottom.
 */
const ICON = 24;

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

/** Two corners laid over each other, as a cropping frame's. */
const CROP_ICON = <path d="M7 3v10a2 2 0 0 0 2 2h10M3 7h10a2 2 0 0 1 2 2v10" />;

/** A mirror's line with an arrow to either side of it: left and right swapped; a quarter turned, top and bottom. */
export const MIRROR_ICON = <path d="M11 3.5v15M7.8 11H3M5.4 8.4 2.8 11l2.6 2.6M14.2 11H19M16.6 8.4 19.2 11l-2.6 2.6" />;

/**
 * An amount from `min` to `max`, kept between the two, in a popup: slid along (not on a phone, where the field is easier to hit) or
 * written in a field, its unit behind. An outline's width, a corner's radius.
 */
export function AmountPopup({ name, unit, value, min, max, step, onValue }: { name: string; unit: string; value: number; min: number; max: number; step: number; onValue: (value: number) => void }) {
  // What is written stays as written while it is being written ("1." on the way to "1.5").
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (v: number) => Math.round(Math.min(max, Math.max(min, v)) * 100) / 100;
  return (
    <div className={`${popover} flex w-max items-center gap-3`}>
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          setDraft(null);
          onValue(clamp(Number(e.target.value)));
        }}
        className="foldie-range w-[160px] max-sm:hidden"
      />
      <label className="flex items-center gap-1.5 whitespace-nowrap">
        <input
          type="number"
          aria-label={`${name} in ${unit}`}
          min={min}
          max={max}
          step={step}
          inputMode="decimal"
          value={draft ?? value}
          onChange={(e) => {
            setDraft(e.target.value);
            const v = Number(e.target.value.replace(",", "."));
            if (e.target.value.trim() && Number.isFinite(v) && v >= 0) onValue(clamp(v));
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="w-[64px] rounded-[10px] border-[length:var(--line)] border-ink-soft/30 bg-[#FFFCFA] px-2 py-1 text-center outline-none focus:border-dusk"
        />
        {unit}
      </label>
    </div>
  );
}

export function Divider() {
  return <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-ink-soft/25 max-sm:mx-px max-sm:h-5" />;
}

/** The bar's own look, floating over the stage: a white pill as tall as the view bar along the bottom. */
export const barShell = `${panel} pointer-events-auto flex w-max max-w-full items-center justify-center gap-0.5 min-h-[46px] rounded-[23px] px-3 py-0 max-sm:min-h-[38px] max-sm:gap-0 max-sm:px-1.5 max-sm:py-[5px] motion-safe:animate-[pop_160ms_ease-out]`;

/**
 * What the picked text can be set in, floating over the stage while a text is
 * picked: font, ink, bold, italic, underline, alignment, then copy, paste, duplicate and bin.
 * A picked sticker gets the same bar with its ink, its lines' width, a mirror either way and the rest; a text sticker its font too.
 * A picked photo gets a crop mode, on or off, the mirrors, copy, paste, duplicate and bin alone; a page with nothing picked, once something
 * is copied, paste alone. Each of those shows only when it is passed.
 * Pressing it never takes focus, so a text being written stays in its field; only the fields of a
 * colour being mixed do.
 */
export function TextBar({
  el,
  photo = false,
  swatches,
  onMix,
  onEdit,
  onStyle,
  onTry,
  tried,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
  onMirror,
  onCrop,
  cropping = false,
  layer,
}: {
  /** The picked text or sticker; none for a photo or the page. */
  el: Exclude<FaceElement, PhotoElement> | null;
  /** A photo is the picked thing. */
  photo?: boolean;
  swatches: Swatch[];
  /** Keeps a newly mixed colour with the saved ones. */
  onMix: (hex: string) => void;
  /** Changes a saved colour, or (null) deletes it. */
  onEdit?: (old: string, hex: string | null) => void;
  /** Sets the look; changes in the same `group` one after another (a slider slid) undo as one. */
  onStyle: (patch: ElementStyle, group?: string) => void;
  /** Shows a look on the picked thing while its colour is being mixed; null takes it off again. */
  onTry: (style: ElementStyle | null) => void;
  /** The look being tried out, if any. */
  tried?: ElementStyle;
  onCopy?: () => void;
  onPaste?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  /** Mirrors the picked thing left to right ("x") or top to bottom ("y"). */
  onMirror?: (along: "x" | "y") => void;
  /** Starts cropping the photo, or ends it. */
  onCrop?: () => void;
  /** The photo is being cropped. */
  cropping?: boolean;
  /** Moves the picked thing a layer up or down among the page's things; one left out is at the top or bottom already. */
  layer?: { forward?: () => void; backward?: () => void };
}) {
  const [open, setOpen] = useState<"font" | "ink" | "fill" | "line" | "corners" | null>(null);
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

  const what = !el ? (photo ? "Photo" : "Page") : el.kind === "text" ? "Text" : el.kind === "label" ? "Text sticker" : el.kind === "shape" ? "Shape" : "Sticker";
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
        <button type="button" aria-label="Delete" data-tip="Delete" onClick={onDelete} className={`${toggle(false)} ${deleteHover}`}>
          <Icon>
            <path d="M4.5 6.5h13M9 6.5V4.5h4v2M6.5 6.5l.8 11h7.4l.8-11" />
          </Icon>
        </button>
      )}
    </>
  );
  const mirror = onMirror && (
    <>
      <button type="button" aria-label="Mirror horizontally" data-tip="Mirror horizontally" onClick={() => onMirror("x")} className={toggle(false)}>
        <Icon>{MIRROR_ICON}</Icon>
      </button>
      <button type="button" aria-label="Mirror vertically" data-tip="Mirror vertically" onClick={() => onMirror("y")} className={toggle(false)}>
        <Icon>
          <g transform="rotate(90 11 11)">{MIRROR_ICON}</g>
        </Icon>
      </button>
      <Divider />
    </>
  );
  const layers = layer && (
    <>
      <button type="button" aria-label="Bring forward" data-tip="Bring forward" disabled={!layer.forward} onClick={layer.forward} className={`${toggle(false)} disabled:pointer-events-none disabled:opacity-35`}>
        <Icon>
          {/* The top one of two layers, filled. */}
          <path d="M4 13.5l7 3.5 7-3.5" />
          <path d="M11 4.5l7 3.5-7 3.5-7-3.5z" fill="currentColor" />
        </Icon>
      </button>
      <button type="button" aria-label="Send backward" data-tip="Send backward" disabled={!layer.backward} onClick={layer.backward} className={`${toggle(false)} disabled:pointer-events-none disabled:opacity-35`}>
        <Icon>
          {/* The bottom one of two layers, filled. */}
          <path d="M11 10.5l7 3.5-7 3.5-7-3.5z" fill="currentColor" />
          <path d="M4 8l7-3.5 7 3.5" />
        </Icon>
      </button>
      <Divider />
    </>
  );
  if (!el) {
    return (
      <div
        role="toolbar"
        aria-label={what}
        onMouseDown={(e) => e.preventDefault()}
        className={`${panel} pointer-events-auto flex w-max max-w-full items-center justify-center gap-0.5 min-h-[46px] rounded-[23px] px-3 py-0 max-sm:min-h-[38px] max-sm:gap-0 max-sm:px-1.5 max-sm:py-[5px] lg:max-w-[calc(100*var(--vw)-448px-2*var(--side))] motion-safe:animate-[pop_160ms_ease-out]`}
      >
        {layers}
        {onCrop && (
          <>
            <button type="button" aria-label="Crop" data-tip="Crop" aria-pressed={cropping} onClick={onCrop} className={toggle(cropping)}>
              <Icon>{CROP_ICON}</Icon>
            </button>
            <Divider />
          </>
        )}
        {mirror}
        {edit}
      </div>
    );
  }

  const isText = el.kind === "text";
  const font = fontOf(hasWords(el) ? el : {});
  const align = (isText && el.align) || "center";
  const nextAlign = TEXT_ALIGNS[(TEXT_ALIGNS.indexOf(align) + 1) % TEXT_ALIGNS.length];
  const pick = (patch: ElementStyle) => {
    onStyle(patch);
    setOpen(null);
  };

  const isLine = el.kind === "shape" && !!shapeOf(el.shape).open;
  /** What a shape's stroke is called in the bar. */
  const stroke = isLine ? "Line" : "Outline";

  /** A colour button and its popup of colours; `value` left out is the colour that suits the page. */
  const colour = (
    key: "ink" | "fill",
    name: string,
    list: string,
    field: "color" | "fill",
    nameOf: (s: Swatch) => string,
    auto: string,
  ) => {
    const value = field === "color" ? el.color : el.kind === "shape" ? el.fill : undefined;
    const shown = tried?.[field] ?? value;
    const onPick = (hex: string | undefined) => pick({ [field]: hex });
    return (
    <div className="relative">
      <button
        type="button"
        aria-label={name}
        data-tip={name}
        aria-haspopup="true"
        aria-expanded={open === key}
        onClick={() => setOpen(open === key ? null : key)}
        className={`${toggle(false)} ${open === key ? "bg-[#E7EDF3]" : ""}`}
      >
        <span
          className={`block size-6 max-sm:size-5 rounded-full border-[length:var(--line)] border-ink-soft/30 ${shown ? "" : AUTO_INK}`}
          style={shown ? { background: shown } : undefined}
        />
      </button>
      {open === key && (
        <div className={`${popover} w-[248px]`}>
          <ColourRow
            label={list}
            swatches={swatches}
            value={value}
            onPick={onPick}
            onTry={(hex) => onTry(hex ? { [field]: hex } : null)}
            onMix={onMix}
            onEdit={onEdit}
            nameOf={nameOf}
            lead={
              <button
                type="button"
                aria-label={auto}
                data-tip={auto}
                aria-pressed={!value}
                onClick={() => onPick(undefined)}
                className={`grid size-[34px] place-items-center rounded-full border-[length:var(--line)] border-ink-soft/30 ${AUTO_INK} outline-offset-2 transition-transform hover:scale-110 ${
                  !value ? "outline-[length:var(--line)] outline-dusk outline-solid" : ""
                }`}
              />
            }
          />
        </div>
      )}
    </div>
    );
  };

  /** The button for how wide lines are drawn, and its popup; `value` is their width now, in mm. */
  const width = (name: string, value: number) => (
    <div className="relative">
      <button
        type="button"
        aria-label={name}
        data-tip={name}
        aria-haspopup="true"
        aria-expanded={open === "line"}
        onClick={() => setOpen(open === "line" ? null : "line")}
        className={`${toggle(false)} ${open === "line" ? "bg-[#E7EDF3]" : ""}`}
      >
        <Icon>
          <path d="M4.5 6.5h13" strokeWidth={0.8} />
          <path d="M4.5 11h13" strokeWidth={1.6} />
          <path d="M4.5 16h13" strokeWidth={2.6} />
        </Icon>
      </button>
      {open === "line" && (
        <AmountPopup name={name} unit="mm" step={0.1} value={Math.round(value * 100) / 100} min={SHAPE_LINE_MIN} max={SHAPE_LINE_MAX} onValue={(line) => onStyle({ line }, "line")} />
      )}
    </div>
  );

  return (
    <div
      ref={root}
      role="toolbar"
      aria-label={what}
      onMouseDown={(e) => e.target instanceof HTMLInputElement || e.preventDefault()}
      className={`${panel} pointer-events-auto flex w-max max-w-full flex-wrap items-center justify-center gap-0.5 min-h-[46px] rounded-[23px] px-3 py-0 max-sm:min-h-[38px] max-sm:gap-0 max-sm:px-1.5 max-sm:py-[5px] lg:max-w-[calc(100*var(--vw)-448px-2*var(--side))] motion-safe:animate-[pop_160ms_ease-out]`}
    >
      {hasWords(el) && (
      <div className="relative">
        <button
          type="button"
          aria-label="Font"
          data-tip="Font"
          aria-haspopup="true"
          aria-expanded={open === "font"}
          onClick={() => setOpen(open === "font" ? null : "font")}
          className={`flex h-[34px] items-center gap-1.5 rounded-full px-4 max-sm:h-7 max-sm:gap-0.5 max-sm:px-2 ${text} transition-colors ${
            open === "font" ? "bg-[#E7EDF3] text-dusk" : "text-ink hover:bg-[#E7EDF3] hover:text-dusk"
          }`}
        >
          <span className="inline-block" style={centred(font)}>{font.name}</span>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" strokeWidth={iconStroke(14, 16)} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open === "font" && (
          <div role="group" aria-label="Fonts" className={`${popover} grid w-max grid-cols-3 gap-3 sm:grid-cols-5`}>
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
                >
                  <span style={centred(f)}>Aa</span>
                </span>
                <span className="mt-1.5 block">{f.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      {el.kind === "shape" ? (
        <>
          {/* A line has no inside to fill, and is nothing but its stroke. */}
          {!isLine && (
            <>
              <button
                type="button"
                aria-label="Filled"
                data-tip="Filled"
                aria-pressed={!!el.filled}
                // The fill is all there is of a shape without its outline: it stays.
                disabled={!!el.filled && el.outline === false}
                onClick={() => onStyle({ filled: el.filled ? undefined : true })}
                className={`${toggle(!!el.filled)} disabled:pointer-events-none`}
              >
                <Icon>
                  {/* A paint bucket, tipped, a drop running off its lip. */}
                  <g data-icon="bucket">
                    {/* Paint in its bottom, solid, as the drop is. */}
                    <path data-icon="paint" d="M5 11.2h10.8l-5.1 5.1a1.6 1.6 0 0 1-2.3 0l-3.7-3.7a1.6 1.6 0 0 1-.3-1.4z" fill="currentColor" stroke="none" />
                    <path d="M10.5 4.5l6 6-5.8 5.8a1.6 1.6 0 0 1-2.3 0l-3.7-3.7a1.6 1.6 0 0 1 0-2.3z" />
                    <path d="M4.8 11.2h11.7" />
                    <path d="M8.5 2.5l2 2" />
                    <path d="M18.3 13.6s1.4 1.6 1.4 2.6a1.4 1.4 0 0 1-2.8 0c0-1 1.4-2.6 1.4-2.6z" fill="currentColor" />
                  </g>
                  {!el.filled && <path data-icon="off" d="M3.5 18.5l15-15" />}
                </Icon>
              </button>
              {el.filled &&
                colour("fill", "Fill colour", "Fill colours", "fill", (s) => `${s.name} fill`, "Fill that suits the page")}
              <Divider />
              <button
                type="button"
                aria-label="Outline"
                data-tip="Outline"
                aria-pressed={el.outline !== false}
                // So is the outline of a shape left unfilled.
                disabled={el.outline !== false && !el.filled}
                onClick={() => onStyle({ outline: el.outline === false ? undefined : false })}
                className={`${toggle(el.outline !== false)} disabled:pointer-events-none`}
              >
                <Icon>
                  {/* One brush stroke, a wave leaning forward: up high, down, and up again not as high. */}
                  <path data-icon="stroke" d="M4.25 15.82C8.17 3.17 12 3.17 11.53 9.69C11.05 16.2 14.59 14.29 17.75 7.77" />
                  {el.outline === false && <path data-icon="off" d="M3.5 18.5l15-15" />}
                </Icon>
              </button>
            </>
          )}
          {el.outline !== false && (
            <>
              {colour("ink", `${stroke} colour`, `${stroke} colours`, "color", (s) => `${s.name} ink`, "Ink that suits the page")}
              {width(`${stroke} width`, shapeLine(el))}
            </>
          )}
          {shapeOf(el.shape).corners && (
            <>
              <Divider />
              <div className="relative">
                <button
                  type="button"
                  aria-label="Corners"
                  data-tip="Corners"
                  aria-haspopup="true"
                  aria-expanded={open === "corners"}
                  onClick={() => setOpen(open === "corners" ? null : "corners")}
                  className={`${toggle(false)} ${open === "corners" ? "bg-[#E7EDF3]" : ""}`}
                >
                  <Icon>
                    <path d="M4.5 17.5V11a6.5 6.5 0 0 1 6.5-6.5h6.5" />
                  </Icon>
                </button>
                {open === "corners" && (
                  <AmountPopup name="Corner radius" unit="mm" step={0.1} value={el.radius ?? 0} min={0} max={maxRadius(el.w, el.h)} onValue={(radius) => onStyle({ radius: radius || undefined }, "radius")} />
                )}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          {colour("ink", `${what} colour`, `${what} colours`, "color", (s) => `${s.name} ink`, "Ink that suits the page")}
          {el.kind === "sticker" && hasLines(el.sticker) && width("Line width", lineOf(el))}
          {el.kind === "label" && width("Line width", labelLine(el))}
        </>
      )}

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
      {layers}
      {mirror}
      {edit}
    </div>
  );
}
