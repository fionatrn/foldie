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
    <footer className="relative isolate overflow-hidden [--fs:clamp(200px,25vw,380px)] border-t-[length:var(--line)] border-dashed border-dusk/50 bg-[#F8F4EF] text-ink">
      {/* Sunshiney's letters run from 0.224 em to 0.911 em below the top of a line-height-1 box: their tops
          line up with "Designs" (56 px padding + one 38 px link row), their feet sit just under the © line. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -left-[0.03em] top-[calc(94px-0.224*var(--fs))] -z-10 select-none font-display text-[length:var(--fs)] leading-none text-white"
      >
        foldie
      </span>

      <div className="flex min-h-[calc(94px+0.687*var(--fs)+28px)] flex-col items-start px-6 pb-10 pt-14 sm:px-16">
        <div className="flex gap-12 text-[20px] leading-[26px] sm:gap-24">
          <ul className="space-y-3">
            {SITE.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="nav-link nav-link-sm whitespace-nowrap">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <a href={PORTFOLIO} target="_blank" rel="noopener noreferrer" className="nav-link nav-link-sm whitespace-nowrap">
                More about me<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
          <ul className="space-y-3">
            {LEGAL.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="nav-link nav-link-sm whitespace-nowrap">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-auto pt-6 text-[18px] leading-[26px] text-ink-soft">© 2026 Fiona Tran</p>
      </div>
    </footer>
  );
}
