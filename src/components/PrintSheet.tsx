import type { Design } from "@/lib/design";
import { netBounds, type NetTemplate } from "@/lib/net";
import { NetSvg } from "./net/NetSvg";

const A4 = { short: 210 - 16, long: 297 - 16 };

export function sheetInfo(net: NetTemplate, scale = 1) {
  const b = netBounds(net);
  const w = Math.round((b.w + 12) * scale);
  const h = Math.round((b.h + 12) * scale);
  const landscape = w > h;
  const fits = landscape ? w <= A4.long && h <= A4.short : w <= A4.short && h <= A4.long;
  return { w, h, landscape, fits };
}

/** The largest scale at which the sheet still fits on A4, either way round. */
export function fitA4Scale(net: NetTemplate) {
  const b = netBounds(net);
  const [long, short] = [b.w + 12, b.h + 12].sort((x, y) => y - x);
  return Math.min(A4.long / long, A4.short / short);
}

/** Hidden on screen; the only thing on the page when printing. True scale in mm. */
export function PrintSheet({ net, design, id, scale = 1 }: { net: NetTemplate; design: Design; id?: string; scale?: number }) {
  const info = sheetInfo(net, scale);
  return (
    <div className="print-only" id={id}>
      <style>{`@media print { @page { size: A4 ${info.landscape ? "landscape" : "portrait"}; } }`}</style>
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
