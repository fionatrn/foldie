import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";

export const metadata: Metadata = { title: "Imprint & privacy" };

// The legal text is set in Inter, like the Figma screen. next/font serves it from this site, so no visitor's browser
// talks to Google for it.
const inter = Inter({ subsets: ["latin"], weight: ["400", "600"] });

const EMAIL = "hello@foldie.fiona-tran.com";

const mail = (
  <a href={`mailto:${EMAIL}`} className="text-dusk underline underline-offset-2 hover:text-[#2A2125]">
    {EMAIL}
  </a>
);

/** A column's title: Inter Semi Bold 28. */
const columnTitle = "text-[28px] font-semibold leading-[1.2] tracking-[-0.02em]";
/** A block's small grey heading: Inter Semi Bold 15. */
const blockTitle = "text-[15px] font-semibold leading-[1.4] text-[#62575B]";

/** One block of the page: a small grey heading, then its text. */
function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className={blockTitle}>{title}</h3>
      <div className="mt-1 space-y-2">{children}</div>
    </section>
  );
}

// The legal page: imprint on the left, privacy on the right, plain on the cream app ground under a hairline.
// Stacked on narrower screens, a second hairline parts them, with more room above it than below.
// The site is run from Germany, so German law (DDG, MStV, TDDDG) and the GDPR apply, written in English
// for everyone who visits.
export default function Imprint() {
  return (
    <div className="relative flex min-h-page flex-col bg-[#F8F4EF] text-ink">
      <SiteNav tone="fold-blue" />

      <main
        className={`${inter.className} mx-5 flex flex-1 flex-col border-t border-[#2A2125]/12 pb-16 pt-10 text-[16px] leading-[1.6] text-[#2A2125] sm:mx-10 sm:mt-[43px] lg:mx-(--edge) sm:pt-12 lg:flex-row lg:items-start lg:gap-16`}
      >
        <section aria-labelledby="imprint" className="border-b border-[#2A2125]/12 pb-14 sm:pb-16 lg:w-[398px] lg:shrink-0 lg:border-b-0 lg:pb-0">
          <h1 id="imprint" className={columnTitle}>
            Imprint
          </h1>
          <div className="mt-3.5 space-y-[22px]">
            <section>
              <h2 className={blockTitle}>Information according to § 5 DDG and § 18 (1) MStV</h2>
              <address className="mt-1 not-italic">
                Fiona Tran
                <br />
                Langedammstraße 13
                <br />
                38100 Braunschweig
                <br />
                Germany
              </address>
            </section>
            <section>
              <h2 className={blockTitle}>Contact</h2>
              <p className="mt-1">Email: {mail}</p>
            </section>
          </div>
        </section>

        <section id="privacy" aria-labelledby="privacy-title" className="min-w-0 flex-1 scroll-mt-6 pt-10 sm:pt-12 lg:pt-0">
          <h2 id="privacy-title" className={columnTitle}>
            Privacy
          </h2>
          <div className="mt-3.5 space-y-[22px]">
            <p>
              The short version: your designs and photos stay on your device. foldie sets no cookies and does not track
              you.
            </p>

            <Part title="Who is responsible">
              <p>Fiona Tran, address and contact in the imprint.</p>
            </Part>

            <Part title="Your designs stay in your browser">
              <p>
                Everything you make in foldie is kept only in your own browser, in its local storage: your designs and
                their names, the photos you add, your texts, the colours you mix and the templates you build. None of it
                is sent to me or to anyone else, and I cannot see it.
              </p>
              <p>
                Photos are read and shrunk on your device. Printing, the PDF and the SVG download are made on your
                device too.
              </p>
              <p>
                This storage is what keeps your work between visits, so it is strictly necessary for the service you ask
                for (§ 25 (2) no. 2 TDDDG). You can delete a design in foldie at any time, or delete everything by
                clearing this site&apos;s data in your browser settings. Because it lives in one browser only, it is
                gone for good when you clear it, and it does not move to another device.
              </p>
            </Part>

            <Part title="Hosting and server log files">
              <p>
                This website is hosted by Ende Solutions (Linus Ende), Kattowitzer Straße 9, 38440 Wolfsburg, Germany,
                under a data processing agreement (Art. 28 GDPR). Incoming traffic is passed on through a server of
                Hetzner Online GmbH, Industriestraße 25, 91710 Gunzenhausen, Germany.
              </p>
              <p>
                When you open a page, your IP address and the date and time of the request are processed to deliver the
                page and keep the site secure. The legal basis is Art. 6 (1) (f) GDPR. The log files are deleted
                automatically after 6 months.
              </p>
            </Part>

            <Part title="Cloudflare">
              <p>
                Cloudflare (Cloudflare, Inc., USA) delivers the site and protects it from attacks. Connection data such
                as your IP address is processed, also in the USA. Cloudflare is certified under the EU-US Data Privacy
                Framework (adequacy decision of the European Commission of 10 July 2023). The legal basis is Art. 6 (1)
                (f) GDPR.
              </p>
            </Part>

            <Part title="Fonts">
              <p>
                The fonts are served from this website itself. Your browser does not connect to Google or any other font
                service.
              </p>
            </Part>

            <Part title="No cookies, no tracking">
              <p>foldie sets no cookies and uses no analytics, tracking or advertising services.</p>
            </Part>

            <Part title="Email">
              <p>
                If you email me, I use what you send only to answer you (Art. 6 (1) (b) or (f) GDPR) and delete it once
                it is no longer needed for that.
              </p>
            </Part>

            <Part title="Links to other sites">
              <p>
                Links to other websites, such as my portfolio, are plain links. Nothing is sent before you click one;
                from then on, that site&apos;s privacy policy applies.
              </p>
            </Part>

            <Part title="Your rights">
              <p>
                You have the right of access, rectification, erasure, restriction of processing and data portability,
                and the right to object to processing based on Art. 6 (1) (f) GDPR. Write to {mail}. You can also
                complain to a data protection supervisory authority, for example the Landesbeauftragte für den
                Datenschutz Niedersachsen.
              </p>
            </Part>

            <p className="text-[14px] leading-[1.5] text-[#62575B]">Last updated: December 2026</p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
