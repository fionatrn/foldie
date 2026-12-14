"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, ViewTransition, type ReactNode } from "react";
import { LINE } from "@/lib/line";
import { onHandOff, TO_HOME, TO_TEMPLATES } from "@/lib/pageTransitions";
import { Logo, type LogoTone } from "./Logo";

const LINKS = [
  { href: "/templates", label: "Templates" },
  { href: "/designs", label: "Designs" },
  { href: "/about", label: "About" },
];

/**
 * The top bar every page shares: logo left, whatever belongs on the right, one centre line, 64 px side margins.
 * On a phone the logo is a size down (84 px wide) and the bar stays one line.
 */
export function SiteHeader({ tone = "graphite", children }: { tone?: LogoTone; children?: ReactNode }) {
  return (
    <header className="relative z-10 flex items-center justify-between gap-x-4 px-5 pt-[22px] pb-4 sm:flex-wrap sm:gap-x-6 sm:gap-y-4 sm:px-10 sm:pt-[38px] lg:px-(--side) lg:pt-(--edge)">
      <ViewTransition name="site-logo" share={onHandOff("logo")} default="none">
        <Link href="/" aria-label="foldie home" className="shrink-0 max-sm:[&_img]:h-[41px] max-sm:[&_img]:w-auto" transitionTypes={[TO_HOME]}>
          <Logo tone={tone} />
        </Link>
      </ViewTransition>
      {children}
    </header>
  );
}

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Navigation M1: logo left, text links right; on a phone the links sit behind a drawn menu icon and open from the right. */
export function SiteNav({ tone = "graphite" }: { tone?: LogoTone }) {
  const path = usePathname();
  const cream = tone === "cream";
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    opener.current?.focus();
  }, []);
  return (
    <SiteHeader tone={tone}>
      <nav
        className={`flex items-center gap-5 text-[18px] tracking-[0.02em] max-sm:hidden sm:gap-[56px] sm:text-[24px] lg:gap-[74px] lg:text-[28px] ${
          cream
            ? "text-[#FFFCFA] [text-shadow:0_1px_6px_rgba(31,28,28,0.35)]"
            : tone === "fold-blue"
              ? "text-dusk"
              : "text-ink"
        }`}
      >
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            transitionTypes={l.href === "/templates" ? [TO_TEMPLATES] : undefined}
            aria-current={isActive(path, l.href) ? "page" : undefined}
            className="nav-link whitespace-nowrap"
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <button
        ref={opener}
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`-mr-2 grid size-11 cursor-pointer place-items-center rounded-full sm:hidden ${cream ? "text-[#FFFCFA]" : tone === "fold-blue" ? "text-dusk" : "text-ink"}`}
      >
        <svg width={32} height={32} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={LINE} strokeLinecap="round" aria-hidden>
          <path d="M6 9.5C12 9 19 10 26 9.4M6 16.2C11 15.8 20 16.6 26 16M6 22.8C13 22.4 18 23.2 26 22.6" />
        </svg>
      </button>
      {open && <MenuDrawer path={path} onClose={close} />}
    </SiteHeader>
  );
}

/** The phone menu: a sheet of cream paper from the right with the three links, a drawn cross to close it. */
function MenuDrawer({ path, onClose }: { path: string; onClose: () => void }) {
  // Focus goes to the sheet itself, not its first link: Safari on iOS drew the keyboard ring and the wave on
  // "Templates" as soon as the menu opened. Tab still goes on to the links.
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    sheet.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 sm:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" aria-label="Close menu" tabIndex={-1} onClick={onClose} className="menu-veil absolute inset-0 cursor-default bg-[rgba(46,44,42,0.28)]" />
      <div ref={sheet} tabIndex={-1} style={{ outline: "none" }} className="menu-sheet absolute inset-y-0 right-0 flex w-1/3 min-w-[148px] flex-col bg-[#F8F4EF] px-5 pt-[88px] text-ink shadow-[-18px_0_40px_-24px_rgba(58,56,54,0.45)]">
        {/* The cross sits exactly where the menu icon was: same box, same place. */}
        <button type="button" aria-label="Close menu" onClick={onClose} className="absolute right-3 top-[22px] grid size-11 cursor-pointer place-items-center rounded-full text-dusk">
          <svg width={26} height={26} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" aria-hidden>
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
        <nav aria-label="Menu" className="flex flex-col items-start gap-6 text-[24px] text-dusk">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={onClose}
              transitionTypes={l.href === "/templates" ? [TO_TEMPLATES] : undefined}
              aria-current={isActive(path, l.href) ? "page" : undefined}
              className="nav-link whitespace-nowrap"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
