import type { Design } from "@/lib/design";
import { netBounds, type NetTemplate } from "@/lib/net";
import { NetSvg } from "./net/NetSvg";

const A4 = { short: 210 - 16, long: 297 - 16 };

export function sheetInfo(net: NetTemplate) {
  const b = netBounds(net);
  const w = Math.round(b.w + 12);
  const h = Math.round(b.h + 12);
  const landscape = w > h;
  const fits = landscape ? w <= A4.long && h <= A4.short : w <= A4.short && h <= A4.long;
  return { w, h, landscape, fits };
}

/** Hidden on screen; the only thing on the page when printing. True scale in mm. */
export function PrintSheet({ net, design, id }: { net: NetTemplate; design: Design; id?: string }) {
  const info = sheetInfo(net);
  return (
    <div className="print-only" id={id}>
      <style>{`@media print { @page { size: A4 ${info.landscape ? "landscape" : "portrait"}; } }`}</style>
      <NetSvg
        net={net}
        design={design}
        idPrefix="print"
        print
        className={info.fits ? undefined : "h-auto max-h-full w-full"}
      />
      <p style={{ font: "9pt var(--font-swanky)", color: "#6E6B67", marginTop: "4mm" }}>
        foldie · {net.name} · cut the solid lines, fold the dashed ones, glue the tabs
      </p>
    </div>
  );
}
