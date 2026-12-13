import type { Design } from "@/lib/design";
import { CREASE_RED } from "@/lib/lines";
import type { NetTemplate } from "@/lib/net";
import { DEFAULT_PAPER, PAGE_MARGIN, placeOn, sheetSize, type Paper } from "@/lib/paper";
import { NetSvg } from "./net/NetSvg";

/** The printed sheet on `paper` at `scale`: its size in whole mm and how it goes on the paper. */
export function sheetInfo(net: NetTemplate, scale = 1, paper: Paper = DEFAULT_PAPER) {
  const [w, h] = sheetSize(net, scale);
  const place = placeOn([w, h], paper);
  return { w: Math.round(w), h: Math.round(h), landscape: place ? place === "landscape" : w > h, fits: !!place };
}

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
  redCreases,
}: {
  net: NetTemplate;
  design: Design;
  id?: string;
  scale?: number;
  paper?: Paper;
  /** Folds and creases in red, apart from the cuts, as printers mark them. */
  redCreases?: boolean;
}) {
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
        creases={redCreases ? CREASE_RED : undefined}
        className={info.fits ? undefined : "h-auto max-h-full w-full"}
      />
      <p style={{ font: "9pt var(--font-swanky)", color: "#6E6B67", marginTop: "4mm" }}>
        foldie · {net.name} · cut the solid lines, fold the dashed ones, glue the tabs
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
