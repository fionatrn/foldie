"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo, type LogoTone } from "./Logo";

const LINKS = [
  { href: "/templates", label: "Templates" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/about", label: "About" },
];

/** Navigation M1: logo left, three text links right, one centre line, 64 px side margins. */
export function SiteNav({ tone = "graphite" }: { tone?: LogoTone }) {
  const path = usePathname();
  const cream = tone === "cream";
  return (
    <header className="relative z-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-6 pt-6 pb-4 sm:px-16 sm:pt-[38px]">
      <Link href="/" aria-label="foldie home" className="shrink-0">
        <Logo tone={tone} />
      </Link>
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
              aria-current={active ? "page" : undefined}
              className={`whitespace-nowrap transition-opacity hover:opacity-75 ${active ? "wavy" : ""}`}
            >
              {l.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
