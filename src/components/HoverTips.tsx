"use client";

import { useEffect, useRef, useState } from "react";
import { cssBox, zoomOf } from "@/lib/zoom";

/**
 * The words shown on hover come from a data-tip attribute on any element, HTML or SVG.
 * They show above it (below, near the top of the screen); data-tip-side="right" puts them beside it,
 * for buttons stacked in a column, where a tip above would cover the one before.
 */
const SELECTOR = "[data-tip]";
/** Wait a beat before the first tip; once one is up, the next shows at once. */
const DELAY = 450;
const WARM = 300;
const GAP = 10;
const EDGE = 8;

type Tip = { text: string; x: number; y: number; side: "above" | "below" | "right" };

/**
 * One tip for the whole app: a dark grey rounded card with
 * beige text. Shows on mouse hover and keyboard focus, never on touch.
 */
export function HoverTips() {
  const [tip, setTip] = useState<Tip | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const target = useRef<Element | null>(null);
  const timer = useRef<number>(0);
  const lastHide = useRef(0);

  useEffect(() => {
    const place = (el: Element) => {
      const text = el.getAttribute("data-tip");
      if (!text) return;
      const r = cssBox(el);
      if (el.getAttribute("data-tip-side") === "right") return setTip({ text, x: r.right + GAP, y: r.top + r.height / 2, side: "right" });
      const below = r.top < 56;
      setTip({ text, x: r.left + r.width / 2, y: below ? r.bottom + GAP : r.top - GAP, side: below ? "below" : "above" });
    };

    const show = (el: Element) => {
      window.clearTimeout(timer.current);
      target.current = el;
      if (Date.now() - lastHide.current < WARM) place(el);
      else timer.current = window.setTimeout(() => place(el), DELAY);
    };

    const hide = () => {
      window.clearTimeout(timer.current);
      if (target.current) lastHide.current = Date.now();
      target.current = null;
      setTip(null);
    };

    const over = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = (e.target as Element).closest?.(SELECTOR) ?? null;
      if (el === target.current) return;
      if (el) show(el);
      else hide();
    };

    const focusIn = (e: FocusEvent) => {
      const el = e.target as Element;
      if (el.matches?.(SELECTOR) && el.matches(":focus-visible")) show(el);
    };

    document.addEventListener("pointerover", over);
    document.addEventListener("pointerdown", hide, true);
    document.addEventListener("focusin", focusIn);
    document.addEventListener("focusout", hide);
    const key = (e: KeyboardEvent) => e.key === "Escape" && hide();
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      window.clearTimeout(timer.current);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", hide, true);
      document.removeEventListener("focusin", focusIn);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("blur", hide);
    };
  }, []);

  // Keep the card on screen once its width is known.
  useEffect(() => {
    const el = bubble.current;
    if (!tip || !el || tip.side === "right") return;
    const half = el.offsetWidth / 2;
    const x = Math.min(Math.max(tip.x, half + EDGE), window.innerWidth / zoomOf(el) - half - EDGE);
    el.style.left = `${x}px`;
  }, [tip]);

  if (!tip) return null;
  return (
    <div
      ref={bubble}
      role="tooltip"
      className="pointer-events-none fixed z-[100] max-w-[260px] rounded-[12px] bg-ink px-3 py-1 text-center text-[18px] leading-[24px] text-[#F8F4EF] shadow-[0_10px_24px_-14px_rgba(58,56,54,0.6)]"
      style={{
        left: tip.x,
        top: tip.y,
        transform: tip.side === "right" ? "translate(0, -50%)" : `translate(-50%, ${tip.side === "below" ? "0" : "-100%"})`,
        transformOrigin: tip.side === "right" ? "left center" : tip.side === "below" ? "top center" : "bottom center",
        animation: "tip-in 140ms cubic-bezier(0.23, 1, 0.32, 1)",
      }}
    >
      {tip.text}
    </div>
  );
}
