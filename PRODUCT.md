# foldie

(Inferred from the user's brief, no interview held. Assumptions are marked.)

## What it is
A web app for designing printable paper folding templates (dielines): cut lines, fold lines and automatic glue tabs. Pick a template (photo booth, shop box, gingerbread house), set dimensions, decorate every face with your own photos, prints, colours and text. Images rotate automatically so they stand upright after folding. A 3D preview folds the net into the finished object. Export as true-scale PDF: print, cut, fold, glue.

MVP: cube only. Photos on 6 faces, 3D preview, PDF export.

## Audience (assumption)
Young creative people who make gifts, keepsakes, party favours and DIY packaging; scrapbookers and stationery lovers. Also portfolio visitors (recruiters, studios) looking at the maker's work.

## Brand commitments (pinned by user)
- Playful and handmade, paper texture, all lowercase. Reference: cindyly.design.
- Display/hand fonts the user likes: Sunshiney, La Belle Aurore, Swanky and Moo Moo, Allison. Any Google/Figma font allowed.
- Tone (user, round 2): elegant and pleasant, whimsical and ethereal, aesthetic, for adults, never childish. Curated colour: a duo (one ground, one ink, at most one accent), never many pastels at once, no yellow-beige mush.
- Round 3 (user): the playful round-1 look (Sunshiney, dielines, scalloped labels) is clearly preferred over the serif/elegant round 2, but with less beige (white paper) and one unified colour scheme with fixed roles.
- Decided (scheme "kirsche & himmel"): taubenblau #CFD9E4 / fold line #6A83A3; colour fills only where something happens (selected face), otherwise line; butter #EFD58A only where truly needed (tiny stars). Open: ink dark red #5C1424 vs graphite #3A3836 (sketchy, like the "le java" pin), font pairing, then logo (logo decided after fonts).
- DECIDED (2026-12-09): fonts Sunshiney (headings) + Swanky and Moo Moo (text, UI) and NO other typefaces; ink graphite #3A3836 (soft #6E6B67). Normal German capitalization, only the logo "foldie" lowercase. Logo still open, to be designed to fit these fonts.
- Copy: the brand is about folding templates in general (Faltvorlagen / Bastelbögen: cubes, boxes and more), never "cube only" in headlines; the cube is off the shelf since 2026-12-29, kept only for designs already made on it.
- DECIDED: start page = variant A (Monet mist background, headline "Drucken, falten, verschenken!", no subtitle). Navigation = M1 (logo left, three text links right in Swanky, active page with a drawn wavy underline), always on the photo background (photo stays behind the nav on every page). Logo and nav share one centre line, 64 px side margins. Crafting zone (editor) nav: still open (E1-E4 on board 12).
- DECIDED logo: L5a, hand-drawn tag with dog-ear around Sunshiney "foldie", no fill, line weight = 0.062 × font size, wobbly lines, grain via texture effect; i-dot is a tiny hand-drawn star. Figma components "Logo / foldie" (Graphit/Creme, built at 120 px, always scaled as a whole so lines stay proportional) and "Logo / Favicon" (f in the tag).
- Start page wish: free Unsplash background (painterly: misty Monet water, Giverny willows, baroque sky ceiling) with a muted filter over it, text and a cream dieline on top, like the "dinda's art space" souvenir-box post.
- Logos like the board's: single colour, fine line, one small twist in a letter (sparkle, petal, oval monogram).
- Inspiration board: soft pastels (blush pink, powder blue, butter yellow, cream), packaging dielines with dashed fold lines, scalloped label frames, bows, fine ink line drawings, script monograms, scissors.

## User flow (decided 2026-12-09)
- Site copy is all English (overrides the German copy above; headline is "Print, fold, gift!").
- Home → one "Get started" button → /templates.
- /templates: square tiles showing the folded example design, name below; on hover the tile shows the flat net. First tile (far left) is "Create your own template".
- Create your own → /templates/new: net editor (add pages on a grid, square or triangle, fold angle per page, glue tabs on edges, page size) → "Decorate it".
- Template tile → "Design it" → /design/new/[template]: the design page (colour, pattern, photo, text per page; live folded preview). A new design is kept from its first change on, under an id of its own, and the address becomes /design/[id].
- Designs are their own things (decided 2026-12-11): many per template, each named ("Cube 1", "Cube 2", renamable), listed at /designs (nav link "Designs") with copy and delete, and as small previews on the template card. Deleting one of your own templates asks first and takes its designs with it.
- Print → /design/[id]/print: folded preview, print/save as PDF at true scale, SVG download, folding instructions, save & print later.
- Imprint & privacy (issue 59): one page /imprint (privacy at /imprint#privacy), English, German law. A footer block (templates-page cream, dashed fold line on top, text on the left: site links, "More about me" to the portfolio, imprint/privacy, © line; a huge white Sunshiney "foldie" right behind the text) under home, about, imprint, templates and designs; the editors and the print page carry none and reach it via the logo (two clicks).
- Designs live in the browser (localStorage): a list of names under foldie:my-designs, each design's pages under foldie:my-design:<id>; nothing is uploaded. Old /craft/... links go to /designs.
- Home is built 1:1 from Figma "03 Startseite / Start A · Monet-Nebel" (English copy: "Print, fold, gift!", "Get started", labels "your template" / "folded"). Logo is the Figma component "Logo / foldie" (SVG tag + Sunshiney "foldıe" + star); cream on the photo, graphite on light pages.
- The other pages are drawn in Figma as boards 05–08 (Vorlagen, Eigene Vorlage, Crafting Zone, Drucken & falten) plus "Bausteine · App" (Knopf / App, Schritte), matching the code.

## Context
Runs at foldie.fiona-tran.com and doubles as a portfolio project.
