import Link from "next/link";
import type { LogoTone } from "./Logo";

/**
 * The legal line under the site pages (home, about, imprint): two small links at the bottom right, on the
 * nav's right edge. The app pages (templates, designs, the editors, print) are workspaces and carry none;
 * the logo takes you home, one click from here.
 */
export function SiteFooter({ tone = "graphite" }: { tone?: LogoTone }) {
  const cream = tone === "cream";
  return (
    <footer
      className={`relative z-10 mt-auto flex justify-end gap-6 px-6 pb-5 pt-2 text-[18px] tracking-[0.02em] sm:gap-10 sm:px-16 sm:pb-6 ${
        cream ? "text-[#FFFCFA] [text-shadow:0_1px_6px_rgba(31,28,28,0.35)]" : "text-ink-soft"
      }`}
    >
      <Link href="/imprint" className="nav-link whitespace-nowrap">
        Imprint
      </Link>
      <Link href="/imprint#privacy" className="nav-link whitespace-nowrap">
        Privacy
      </Link>
    </footer>
  );
}
