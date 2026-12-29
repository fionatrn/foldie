import Link from "next/link";
import type { ReactNode } from "react";
import { deleteHover } from "@/components/appStyles";
import { ICON_LINE } from "@/lib/line";

// The round buttons of a template or a design: on its card on the right, and on its small card on the shelf.

const ICONS = {
  edit: "M14.5 4.5l3 3L8 17l-4 1 1-4z M12.5 6.5l3 3",
  download: "M11 3.5V14 M7.5 10.5L11 14l3.5-3.5 M4 15.5V18a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5",
  copy: "M8 8h10v10H8z M14 8V4H4v10h4",
  delete: "M4 6.5h14 M9 6.5V4.5h4v2 M6 6.5l1 11.5h8l1-11.5 M9.5 10v5 M12.5 10v5",
};

/** One round button; with an `href` it is a link. */
export function CardAction({ icon, label, tip, href, onClick }: { icon: keyof typeof ICONS; label: string; tip: string; href?: string; onClick: () => void }) {
  const look = `grid size-[42px] shrink-0 cursor-pointer place-items-center rounded-full text-ink transition-colors duration-150 hover:bg-[#E7EDF3] hover:text-dusk ${icon === "delete" ? deleteHover : ""}`;
  const drawing = (
    <svg width={24} height={24} viewBox="0 0 22 22" aria-hidden fill="none" stroke="currentColor" strokeWidth={ICON_LINE} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[icon]} vectorEffect="non-scaling-stroke" />
    </svg>
  );
  return href ? (
    <Link href={href} aria-label={label} data-tip={tip} onClick={onClick} className={look}>
      {drawing}
    </Link>
  ) : (
    <button type="button" aria-label={label} data-tip={tip} aria-haspopup={icon === "delete" ? "dialog" : undefined} onClick={onClick} className={look}>
      {drawing}
    </button>
  );
}

/** The buttons beside the name on the card on the right. */
export function CardActions({ children }: { children: ReactNode }) {
  return <div className="-mr-1 mt-0.5 flex shrink-0 items-center">{children}</div>;
}

/**
 * The same buttons on a small card, in one white pill at its top right while the mouse is on the card or a key brings
 * the focus there; the circle under the mouse keeps clear of the pill's edge, as in the tool bars (34 px in 46). On a laptop only: on an iPad or a phone they are on the card on the right alone.
 */
export function TileActions({ children }: { children: ReactNode }) {
  return (
    <div className="absolute right-2 top-2 hidden h-[46px] items-center gap-1 rounded-full bg-white px-1.5 opacity-0 shadow-[0_10px_24px_-14px_rgba(58,56,54,0.6)] transition-opacity duration-150 group-hover/tile:opacity-100 has-focus-visible:opacity-100 laptop:flex *:size-[34px]!">
      {children}
    </div>
  );
}
