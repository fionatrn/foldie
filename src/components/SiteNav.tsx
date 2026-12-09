"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ViewTransition, type ReactNode } from "react";
import { onHandOff, TO_HOME, TO_TEMPLATES } from "@/lib/pageTransitions";
import { Logo, type LogoTone } from "./Logo";

const LINKS = [
  { href: "/templates", label: "Templates" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/about", label: "About" },
];

/** The top bar every page shares: logo left, whatever belongs on the right, one centre line, 64 px side margins. */
export function SiteHeader({ tone = "graphite", children }: { tone?: LogoTone; children?: ReactNode }) {
  return (
    <header className="relative z-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-6 pt-6 pb-4 sm:px-16 sm:pt-[38px]">
      <ViewTransition name="site-logo" share={onHandOff("logo-swap")} default="none">
        <Link href="/" aria-label="foldie home" className="shrink-0" transitionTypes={[TO_HOME]}>
          <Logo tone={tone} />
        </Link>
      </ViewTransition>
      {children}
    </header>
  );
}

/** Navigation M1: logo left, three text links right. */
export function SiteNav({ tone = "graphite" }: { tone?: LogoTone }) {
  const path = usePathname();
  const cream = tone === "cream";
  return (
    <SiteHeader tone={tone}>
      <nav
        className={`flex items-center gap-5 text-[18px] tracking-[0.02em] sm:gap-[74px] sm:text-[28px] ${
          cream ? "text-[#FFFCFA] [text-shadow:0_1px_6px_rgba(31,28,28,0.35)]" : "text-ink"
        }`}
      >
        {LINKS.map((l) => {
          const active = path === l.href || path.startsWith(`${l.href}/`);
          return (
            <Link
              key={l.href}
              href={l.href}
              transitionTypes={l.href === "/templates" ? [TO_TEMPLATES] : undefined}
              aria-current={active ? "page" : undefined}
              className="nav-link whitespace-nowrap"
            >
              {l.label}
            </Link>
          );
        })}
      </nav>
    </SiteHeader>
  );
}
