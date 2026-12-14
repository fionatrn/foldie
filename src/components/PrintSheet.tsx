import type { Design } from "@/lib/design";
import type { NetTemplate } from "@/lib/net";
import { DEFAULT_PAPER, fitsOn, PAGE_MARGIN, placeOn, sheetSize, SHEET_FOOT, type Paper } from "@/lib/paper";
import { netPieces, pieceNet } from "@/lib/pieces";
import { printSheets } from "@/lib/sheets";
import { NetSvg } from "./net/NetSvg";

/**
 * The printed sheet on `paper` at `scale`: its size in whole mm, how it goes on the paper, whether it fits (a net in pieces:
 * every piece on a sheet of its own at least) and how many sheets it takes.
 */
export function sheetInfo(net: NetTemplate, scale = 1, paper: Paper = DEFAULT_PAPER) {
  const [w, h] = sheetSize(net, scale);
  const place = placeOn([w, h], paper);
  const sheets = netPieces(net).length > 1 ? printSheets(net, scale, paper).length : 1;
  return { w: Math.round(w), h: Math.round(h), landscape: place ? place === "landscape" : w > h, fits: fitsOn(net, scale, paper), sheets };
}

/** The line at a sheet's foot: what to do with it. */
const how = (noCreases?: boolean) => (noCreases ? "cut the lines, fold between the pages, glue the tabs" : "cut the solid lines, fold the dashed ones, glue the tabs");

const footStyle = { font: "9pt var(--font-swanky)", color: "#6E6B67" };

/**
 * Hidden on screen; the only thing on the page when printing. True scale in mm.
 * The page is always printed upright: a sheet that goes on the paper sideways is turned on it here, since Safari
 * does not take `@page { size: landscape }` and printed it upright, too big, over two pages.
 */
export function PrintSheet({
  net,
  design,
  id,
  scale = 1,
  paper = DEFAULT_PAPER,
  noCreases,
}: {
  net: NetTemplate;
  design: Design;
  id?: string;
  scale?: number;
  paper?: Paper;
  /** Only the cuts printed: no folds or creases. */
  noCreases?: boolean;
}) {
  if (netPieces(net).length > 1) return <PieceSheets net={net} design={design} id={id} scale={scale} paper={paper} noCreases={noCreases} />;
  const info = sheetInfo(net, scale, paper);
  const turned = info.fits && info.landscape;
  // The printable area, upright. One sheet, never more: a net that fills the page leaves no room for the line
  // under it, which is cut off rather than spilling onto a second, otherwise empty page.
  const [across, down] = [paper.w - PAGE_MARGIN * 2, paper.h - PAGE_MARGIN * 2];
  const sheet = (
    <>
      <NetSvg
        net={net}
        design={design}
        idPrefix="print"
        print
        scale={scale}
        folds={!noCreases}
        className={info.fits ? undefined : "h-auto max-h-full w-full"}
      />
      <p style={{ ...footStyle, marginTop: "4mm" }}>
        foldie · {net.name} · {how(noCreases)}
      </p>
    </>
  );
  return (
    <div className="print-only" id={id} style={{ width: `${across}mm`, maxHeight: `${down}mm`, height: turned ? `${down}mm` : undefined, overflow: "hidden" }}>
      <style>{`@media print { @page { size: ${paper.css} portrait; } }`}</style>
      {turned ? (
        // Laid along the long side, then turned a quarter clockwise onto the upright page.
        <div style={{ width: `${down}mm`, transformOrigin: "top left", transform: `translateX(${across}mm) rotate(90deg)` }}>{sheet}</div>
      ) : (
        sheet
      )}
    </div>
  );
}

/**
 * A net in pieces, printed: the pieces laid out on as few sheets as hold them (see `printSheets`), each whole on one,
 * each sheet a page of its own with its line at the foot.
 */
function PieceSheets({ net, design, id, scale, paper, noCreases }: { net: NetTemplate; design: Design; id?: string; scale: number; paper: Paper; noCreases?: boolean }) {
  const [across, down] = [paper.w - PAGE_MARGIN * 2, paper.h - PAGE_MARGIN * 2];
  const sheets = printSheets(net, scale, paper);
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return (
    <div className="print-only" id={id} style={{ width: `${across}mm` }}>
      <style>{`@media print { @page { size: ${paper.css} portrait; } }`}</style>
      {sheets.map((sheet, i) => (
        <div
          key={i}
          data-sheet-page=""
          style={{ width: `${across}mm`, height: `${down}mm`, overflow: "hidden", breakAfter: i < sheets.length - 1 ? "page" : undefined }}
        >
          <svg data-sheet={i + 1} width={`${across}mm`} height={`${down - SHEET_FOOT}mm`} viewBox={`0 0 ${across} ${down - SHEET_FOOT}`} xmlns="http://www.w3.org/2000/svg">
            {sheet.pieces.map((p) => {
              const b = p.bounds;
              // Turned clockwise about its top left corner, then moved so its box lands on its place.
              const [dx, dy] = { 0: [0, 0], 90: [p.w, 0], 180: [p.w, p.h], 270: [0, p.h] }[p.turn];
              const place = `translate(${r(p.x + dx)} ${r(p.y + dy)})${p.turn ? ` rotate(${p.turn})` : ""}`;
              return (
                <g key={p.root} data-piece={p.root} transform={`${place} scale(${scale}) translate(${r(-b.minX)} ${r(-b.minY)})`}>
                  <NetSvg
                    net={pieceNet(net, p.root)}
                    design={design}
                    idPrefix={`print-${p.root}`}
                    print
                    nested
                    margin={0}
                    scale={scale}
                    folds={!noCreases}
                  />
                </g>
              );
            })}
          </svg>
          <p style={{ ...footStyle, margin: 0, lineHeight: `${SHEET_FOOT}mm` }}>
            foldie · {net.name} · {sheets.length > 1 && `${i + 1} of ${sheets.length} · `}{how(noCreases)}
          </p>
        </div>
      ))}
    </div>
  );
}
