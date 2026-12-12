import Link from "next/link";

const SITE = [
  { href: "/templates", label: "Templates" },
  { href: "/designs", label: "Designs" },
  { href: "/about", label: "About" },
];
const LEGAL = [
  { href: "/imprint", label: "Imprint" },
  { href: "/imprint#privacy", label: "Privacy" },
];
const PORTFOLIO = "https://fiona-tran.com";

/**
 * The footer under the site and browse pages (home, about, imprint, templates, designs): a block of the
 * templates page's cream paper behind a fold line, links on the left and a huge white "foldie" right behind them.
 * The editors and the print page are workspaces and carry none; their logo is two clicks from here.
 */
export function SiteFooter() {
  return (
    <footer className="relative isolate overflow-hidden border-t-[length:var(--line)] border-dashed border-dusk/50 bg-[#F8F4EF] text-ink">
      <span
        aria-hidden
        className="pointer-events-none absolute -left-[0.03em] top-1/2 -z-10 -translate-y-[60%] select-none font-display text-[clamp(140px,24vw,360px)] leading-none text-white"
      >
        foldie
      </span>

      <div className="flex min-h-[clamp(260px,24vw,360px)] flex-col items-start justify-center gap-8 px-6 py-12 sm:px-16 sm:py-14">
        <div className="flex gap-12 text-[20px] leading-[26px] sm:gap-24">
          <ul className="space-y-3">
            {SITE.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="nav-link whitespace-nowrap">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <a href={PORTFOLIO} target="_blank" rel="noopener noreferrer" className="nav-link whitespace-nowrap">
                More about me<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
          <ul className="space-y-3">
            {LEGAL.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="nav-link whitespace-nowrap">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[18px] text-ink-soft">© 2026 Fiona Tran</p>
      </div>
    </footer>
  );
}
