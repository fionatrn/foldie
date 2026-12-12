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
 * buttons' fold blue, a huge lighter-blue "foldie" in the background bottom left, links top left.
 * The editors and the print page are workspaces and carry none; their logo is two clicks from here.
 */
export function SiteFooter() {
  return (
    <footer className="relative isolate overflow-hidden bg-dusk text-[#FFFCFA]">
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-[0.06em] -left-[0.03em] -z-10 select-none font-display text-[clamp(150px,28vw,420px)] leading-none text-[#8A9EBA]"
      >
        foldie
      </span>

      <div className="flex flex-col items-start gap-8 px-6 pb-[clamp(110px,20vw,300px)] pt-12 sm:px-16 sm:pt-14">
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
        <p className="text-[18px] text-[#FFFCFA]/80">© 2026 Fiona Tran</p>
      </div>
    </footer>
  );
}
