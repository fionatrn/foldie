import type { Design } from "@/lib/design";
import type { NetTemplate } from "@/lib/net";
import { DEFAULT_PAPER, PAGE_MARGIN, placeOn, sheetSize, type Paper } from "@/lib/paper";
import { NetSvg } from "./net/NetSvg";

/** The printed sheet on `paper` at `scale`: its size in whole mm and how it goes on the paper. */
export function sheetInfo(net: NetTemplate, scale = 1, paper: Paper = DEFAULT_PAPER) {
  const [w, h] = sheetSize(net, scale);
  const place = placeOn([w, h], paper);
  return { w: Math.round(w), h: Math.round(h), landscape: place ? place === "landscape" : w > h, fits: !!place };
}

/** Hidden on screen; the only thing on the page when printing. True scale in mm. */
export function PrintSheet({
  net,
  design,
  id,
  scale = 1,
  paper = DEFAULT_PAPER,
}: {
  net: NetTemplate;
  design: Design;
  id?: string;
  scale?: number;
  paper?: Paper;
}) {
  const info = sheetInfo(net, scale, paper);
  // One sheet, never more: a net that fills the page leaves no room for the line under it, which is cut
  // off rather than spilling onto a second, otherwise empty page.
  const pageHeight = (info.landscape ? paper.w : paper.h) - PAGE_MARGIN * 2;
  return (
    <div className="print-only" id={id} style={{ maxHeight: `${pageHeight}mm`, overflow: "hidden" }}>
      <style>{`@media print { @page { size: ${paper.css} ${info.landscape ? "landscape" : "portrait"}; } }`}</style>
      <NetSvg
        net={net}
        design={design}
        idPrefix="print"
        print
        scale={scale}
        className={info.fits ? undefined : "h-auto max-h-full w-full"}
      />
      <p style={{ font: "9pt var(--font-swanky)", color: "#6E6B67", marginTop: "4mm" }}>
        foldie · {net.name} · cut the solid lines, fold the dashed ones, glue the tabs
      </p>
    </div>
  );
}
