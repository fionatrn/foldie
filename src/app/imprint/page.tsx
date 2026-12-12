import type { Metadata } from "next";
import type { ReactNode } from "react";
import { panel } from "@/components/appStyles";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";

export const metadata: Metadata = { title: "Imprint & privacy" };

const EMAIL = "hello@fiona-tran.com";

const mail = (
  <a href={`mailto:${EMAIL}`} className="underline decoration-dusk/60 underline-offset-4 hover:text-dusk">
    {EMAIL}
  </a>
);

/** One part of the privacy notice: a small Sunshiney heading, then its text. */
function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 first-of-type:mt-6">
      <h3 className="font-display text-[28px] leading-[34px]">{title}</h3>
      <div className="mt-2 space-y-3">{children}</div>
    </section>
  );
}

// The legal page: imprint on the left, privacy on the right, white cards on the cream app ground.
// The site is run from Germany, so German law (DDG, MStV, TDDDG) and the GDPR apply, written in English
// for everyone who visits.
export default function Imprint() {
  return (
    <div className="relative flex min-h-svh flex-col bg-[#F8F4EF] text-ink">
      <SiteNav />

      <main className="grid w-full flex-1 items-start gap-5 px-6 pb-8 pt-2 text-[20px] leading-[28px] sm:px-16 sm:pt-[22px] lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-labelledby="imprint" className={`${panel} p-6 sm:p-10 lg:sticky lg:top-6`}>
          <h1 id="imprint" className="font-display text-[44px] leading-[52px]">
            Imprint
          </h1>
          <p className="mt-2 text-ink-soft">Information according to § 5 DDG and § 18 (1) MStV</p>

          <address className="mt-6 not-italic">
            Fiona Tran
            <br />
            Langedammstraße 13
            <br />
            38100 Braunschweig
            <br />
            Germany
          </address>

          <h2 className="mt-6 font-display text-[28px] leading-[34px]">Contact</h2>
          <p className="mt-2">Email: {mail}</p>
        </section>

        <section id="privacy" aria-labelledby="privacy-title" className={`${panel} scroll-mt-6 p-6 sm:p-10`}>
          <h2 id="privacy-title" className="font-display text-[44px] leading-[52px]">
            Privacy
          </h2>
          <p className="mt-2">
            The short version: your designs and photos stay on your device. foldie sets no cookies and does not track you.
          </p>

          <Part title="Who is responsible">
            <p>Fiona Tran, address and contact in the imprint.</p>
          </Part>

          <Part title="Your designs stay in your browser">
            <p>
              Everything you make in foldie is kept only in your own browser, in its local storage: your designs and their
              names, the photos you add, your texts, the colours you mix and the templates you build. None of it is sent to
              me or to anyone else, and I cannot see it.
            </p>
            <p>
              Photos are read and shrunk on your device. Printing, the PDF and the SVG download are made on your device too.
            </p>
            <p>
              This storage is what keeps your work between visits, so it is strictly necessary for the service you ask for
              (§ 25 (2) no. 2 TDDDG). You can delete a design in foldie at any time, or delete everything by clearing this
              site&apos;s data in your browser settings. Because it lives in one browser only, it is gone for good when you
              clear it, and it does not move to another device.
            </p>
          </Part>

          <Part title="Hosting and server log files">
            <p>
              This website is hosted by Ende Solutions (Linus Ende), Kattowitzer Straße 9, 38440 Wolfsburg, Germany, under a
              data processing agreement (Art. 28 GDPR). Incoming traffic is passed on through a server of Hetzner Online GmbH,
              Industriestraße 25, 91710 Gunzenhausen, Germany.
            </p>
            <p>
              When you open a page, your IP address and the date and time of the request are processed to deliver the page
              and keep the site secure. The legal basis is Art. 6 (1) (f) GDPR. The log files are deleted automatically after
              6 months.
            </p>
          </Part>

          <Part title="Cloudflare">
            <p>
              Cloudflare (Cloudflare, Inc., USA) delivers the site and protects it from attacks. Connection data such as your
              IP address is processed, also in the USA. Cloudflare is certified under the EU-US Data Privacy Framework
              (adequacy decision of the European Commission of 10 July 2023). The legal basis is Art. 6 (1) (f) GDPR.
            </p>
          </Part>

          <Part title="Fonts">
            <p>The fonts are served from this website itself. Your browser does not connect to Google or any other font service.</p>
          </Part>

          <Part title="No cookies, no tracking">
            <p>foldie sets no cookies and uses no analytics, tracking or advertising services.</p>
          </Part>

          <Part title="Email">
            <p>
              If you email me, I use what you send only to answer you (Art. 6 (1) (b) or (f) GDPR) and delete it once it is no
              longer needed for that.
            </p>
          </Part>

          <Part title="Links to other sites">
            <p>
              Links to other websites, such as my portfolio, are plain links. Nothing is sent before you click one; from then
              on, that site&apos;s privacy policy applies.
            </p>
          </Part>

          <Part title="Your rights">
            <p>
              You have the right of access, rectification, erasure, restriction of processing and data portability, and the
              right to object to processing based on Art. 6 (1) (f) GDPR. Write to {mail}. You can also complain to a data
              protection supervisory authority, for example the Landesbeauftragte für den Datenschutz Niedersachsen.
            </p>
          </Part>

          <p className="mt-8 text-ink-soft">Last updated: December 2026</p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
