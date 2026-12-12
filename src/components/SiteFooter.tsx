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

/**
 * The footer under the site and browse pages (home, about, imprint, templates, designs): a block of the
 * templates page's cream paper behind a fold line, links on the left and a huge white "foldie" bottom right.
 * The editors and the print page are workspaces and carry none; their logo is two clicks from here.
 */
export function SiteFooter() {
  return (
    <footer className="relative isolate overflow-hidden border-t-[length:var(--line)] border-dashed border-dusk/50 bg-[#F8F4EF] text-ink">
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-[0.06em] -right-[0.03em] -z-10 select-none font-display text-[clamp(150px,28vw,420px)] leading-none text-white"
      >
        foldie
      </span>

      <div className="flex min-h-[300px] flex-col justify-between gap-12 px-6 pb-8 pt-12 sm:min-h-[360px] sm:px-16 sm:pb-[38px] sm:pt-14">
        <div className="flex gap-16 text-[20px] leading-[26px] sm:gap-24">
          <ul className="space-y-3">
            {SITE.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="nav-link whitespace-nowrap">
                  {l.label}
                </Link>
              </li>
            ))}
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
