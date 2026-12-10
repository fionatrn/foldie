"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { appGrid, appPage, foldViewer, nextPill, outlinePill, panel, scrollBody, scrollPanel, text, title } from "@/components/appStyles";
import { DrawnArrow } from "@/components/DrawnArrow";
import { FoldViewer } from "@/components/net/FoldViewer";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import { LINE } from "@/lib/line";
import { CUSTOM_NET_KEY, textOn, type Design } from "@/lib/design";
import { centroid, classifyEdges, foldTree, tabPolygon, tabSides, type Vec2 } from "@/lib/net";
import {
  cellId,
  cubeCustomNet,
  customToTemplate,
  emptyCustomNet,
  type Cell,
  type CustomNet,
} from "@/lib/templates";
import { loadCustomNet } from "@/lib/useProject";

/** Tips and notes under the controls: a touch smaller and softer than running text. */
const hint = "text-[18px] leading-[24px] text-ink-soft";

const pts = (p: Vec2[]) => p.map((q) => q.join(",")).join(" ");

/** The cell on the far side of an edge, if the edge is a full grid side. */
function cellAcross(a: Vec2, b: Vec2, faceCentre: Vec2, s: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const axisAligned = Math.abs(a[0] - b[0]) < 0.01 || Math.abs(a[1] - b[1]) < 0.01;
  if (!axisAligned || Math.abs(len - s) > 0.01) return null;
  const m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const n: Vec2 = [m[0] - faceCentre[0], m[1] - faceCentre[1]];
  const nl = Math.hypot(...n);
  const p: Vec2 = [m[0] + (n[0] / nl) * (s / 2), m[1] + (n[1] / nl) * (s / 2)];
  // Snap the outward direction to the grid axis.
  const horizontal = Math.abs(a[1] - b[1]) < 0.01;
  const col = Math.floor((horizontal ? m[0] : p[0]) / s);
  const row = Math.floor((horizontal ? p[1] : m[1]) / s);
  return { col, row };
}

export function NetEditor() {
  const router = useRouter();
  const [net, setNetState] = useState<CustomNet>(() => loadCustomNet() ?? emptyCustomNet());
  const [selected, setSelected] = useState<string | null>(net.root);
  const [toast, setToast] = useState<string | null>(null);
  /** The folded preview has been turned once, so the drag hint can go. */
  const [turned, setTurned] = useState(false);

  const setNet = (next: CustomNet) => {
    setNetState(next);
    try {
      localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(next));
    } catch {
      /* storage full: keep working in memory */
    }
  };
  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  const s = net.size;
  const template = customToTemplate(net);
  const edges = classifyEdges(template);
  const facesById = new Map(template.faces.map((f) => [f.id, f]));
  const cell = selected ? net.cells[selected] : null;

  // Empty grid cells next to a face: where a new page can go.
  const ghosts = new Map<string, { col: number; row: number }>();
  for (const e of edges) {
    if (e.kind === "fold") continue;
    const f = facesById.get(e.face)!;
    const c = cellAcross(e.a, e.b, centroid(f.points), s);
    if (c && !net.cells[cellId(c.col, c.row)]) ghosts.set(cellId(c.col, c.row), c);
  }

  // A fixed 6×6 board that only grows when the net outgrows it, so nothing jumps while you click.
  const cols = [0, 5, ...Object.values(net.cells).map((c) => c.col), ...[...ghosts.values()].map((g) => g.col)];
  const rows = [0, 5, ...Object.values(net.cells).map((c) => c.row), ...[...ghosts.values()].map((g) => g.row)];
  const vb = {
    x: (Math.min(...cols) - 0.6) * s,
    y: (Math.min(...rows) - 0.6) * s,
    w: (Math.max(...cols) - Math.min(...cols) + 2.2) * s,
    h: (Math.max(...rows) - Math.min(...rows) + 2.2) * s,
  };

  const addCell = (col: number, row: number) => {
    const id = cellId(col, row);
    setNet({ ...net, cells: { ...net.cells, [id]: { col, row, shape: "square", dir: 0, fold: 90 } } });
    setSelected(id);
  };

  const updateCell = (patch: Partial<Cell>) => {
    if (!selected || !cell) return;
    const shapeChanged = patch.shape && patch.shape !== cell.shape;
    const dirChanged = patch.dir !== undefined && patch.dir !== cell.dir;
    setNet({
      ...net,
      cells: { ...net.cells, [selected]: { ...cell, ...patch } },
      tabs: shapeChanged || dirChanged ? net.tabs.filter((t) => !t.startsWith(`${selected}:`)) : net.tabs,
    });
  };

  const makeTriangle = () => {
    if (!cell) return;
    // Put the base against a neighbouring page.
    const n = [
      [cell.col, cell.row - 1, 2],
      [cell.col + 1, cell.row, 3],
      [cell.col, cell.row + 1, 0],
      [cell.col - 1, cell.row, 1],
    ].find(([c, r]) => net.cells[cellId(c, r)]);
    updateCell({ shape: "triangle", dir: n ? n[2] : 0 });
  };

  const removeCell = () => {
    if (!selected) return;
    const ids = Object.keys(net.cells);
    if (ids.length === 1) return flash("A net needs at least one page");
    const cells = { ...net.cells };
    delete cells[selected];
    const root = selected === net.root ? Object.keys(cells)[0] : net.root;
    const next: CustomNet = { ...net, cells, root, tabs: net.tabs.filter((t) => !t.startsWith(`${selected}:`)) };
    const reached = foldTree(customToTemplate(next)).size;
    if (reached < Object.keys(cells).length) return flash("That would cut the net in two");
    setNet(next);
    setSelected(null);
  };

  const toggleTab = (face: string, edge: number) => {
    const k = `${face}:${edge}`;
    setNet({ ...net, tabs: net.tabs.includes(k) ? net.tabs.filter((t) => t !== k) : [...net.tabs, k] });
  };

  const order = Object.keys(net.cells);
  const previewDesign: Design = Object.fromEntries(
    order.map((id, i) => {
      const face = facesById.get(id);
      return [
        id,
        { fill: i % 2 ? "#CFD9E4" : "#FFFFFF", pattern: "none", elements: face ? [textOn(face, String(i + 1), `${id}-n`)] : [] },
      ];
    }),
  );

  return (
    <div className={appPage}>
      <SiteHeader tone="fold-blue">
        <Steps current={0} hrefs={["/templates", "/craft/custom"]} onStep={(i) => i === 1 && setNet(net)} />
      </SiteHeader>

      <main className={appGrid}>
        <aside aria-label="Template settings" className={scrollPanel}>
          <div className={`space-y-7 p-5 ${text} lg:pb-5 lg:pr-4 lg:pt-2 ${scrollBody}`}>
          <div>
            <h1 className={title}>Your own template</h1>
            <ul className={`mt-3 space-y-2 ${hint}`}>
              <li>
                <span className="text-dusk">+</span> next to a page adds a new page
              </li>
              <li>Click a solid edge to add or remove a glue tab</li>
              <li>Click a page to change its shape or fold</li>
            </ul>
          </div>

          <label className="block">
            <span className="mb-2 block">Name</span>
            <input
              value={net.name}
              onChange={(e) => setNet({ ...net, name: e.target.value })}
              className="w-full rounded-[10px] border-[length:var(--line)] border-ink-soft/30 bg-white px-3 py-1.5 outline-none focus:border-dusk"
            />
          </label>

          <label className="block">
            <span className="mb-2 flex justify-between">
              Page size <span>{s} mm</span>
            </span>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={s}
              onChange={(e) => setNet({ ...net, size: Number(e.target.value) })}
              className="foldie-range w-full"
            />
          </label>

          {cell && selected ? (
            <div className="space-y-5 border-t-[length:var(--line)] border-dashed border-ink-soft/40 pt-6">
              <h2 className={title}>
                Page {order.indexOf(selected) + 1}
                {selected === net.root && <span className={`ml-2 font-sans ${text} text-dusk`}>base</span>}
              </h2>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={cell.shape === "square"}
                  className={`${outlinePill} ${cell.shape === "square" ? "border-dusk! bg-[#CFD9E4]!" : ""}`}
                  onClick={() => updateCell({ shape: "square" })}
                >
                  Square
                </button>
                <button
                  type="button"
                  aria-pressed={cell.shape === "triangle"}
                  className={`${outlinePill} ${cell.shape === "triangle" ? "border-dusk! bg-[#CFD9E4]!" : ""}`}
                  onClick={makeTriangle}
                >
                  Triangle
                </button>
                {cell.shape === "triangle" && (
                  <button
                    type="button"
                    className="px-2 text-ink-soft hover:text-dusk"
                    onClick={() => updateCell({ dir: (cell.dir + 1) % 4 })}
                    aria-label="Turn triangle"
                  >
                    ↻
                  </button>
                )}
              </div>

              {selected === net.root ? (
                <p className={hint}>The base stays flat; everything else folds around it.</p>
              ) : (
                <label className="block">
                  <span className="mb-2 flex justify-between">
                    Fold <span>{cell.fold}°</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    value={cell.fold}
                    onChange={(e) => updateCell({ fold: Number(e.target.value) })}
                    className="foldie-range w-full"
                  />
                  <span className="mt-2 flex gap-4">
                    {[90, 120, 135].map((a) => (
                      <button key={a} type="button" onClick={() => updateCell({ fold: a })} className="text-ink-soft hover:text-dusk">
                        {a}°
                      </button>
                    ))}
                  </span>
                </label>
              )}

              <div className="flex flex-wrap gap-x-5 gap-y-1">
                {selected !== net.root && (
                  <button type="button" onClick={() => setNet({ ...net, root: selected })} className="hover:text-dusk">
                    Make this the base
                  </button>
                )}
                <button type="button" onClick={removeCell} className="hover:text-[#9b3b3b]">
                  Delete page
                </button>
              </div>
            </div>
          ) : (
            <p className="border-t-[length:var(--line)] border-dashed border-ink-soft/40 pt-5">
              {order.length} {order.length === 1 ? "page" : "pages"}, {net.tabs.length} glue tabs
            </p>
          )}
          </div>
        </aside>

        <section className={`${panel} grid min-h-[440px] place-items-center p-4 lg:min-h-0`} aria-label="Net editor">
          <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="h-full max-h-[72vh] w-full">
            <defs>
              <pattern id="grid" width={s} height={s} patternUnits="userSpaceOnUse">
                <path d={`M ${s} 0 L 0 0 0 ${s}`} fill="none" stroke="#CFD9E4" strokeWidth={1} vectorEffect="non-scaling-stroke" />
              </pattern>
            </defs>
            <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="url(#grid)" />

            {edges
              .filter((e) => e.kind === "tab")
              .map((e) => {
                const tab = tabPolygon(facesById.get(e.face)!, e.a, e.b, Math.max(6, s * 0.16));
                return (
                  <g key={`t${e.face}${e.edge}`}>
                    <polygon points={pts(tab)} fill="#E8EEF4" />
                    <polyline
                      points={pts(tabSides(tab))}
                      fill="none"
                      stroke="#3A3836"
                      strokeWidth={LINE}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                );
              })}

            {[...ghosts.entries()].map(([id, g]) => (
              <g key={id} className="group cursor-pointer" onClick={() => addCell(g.col, g.row)} data-tip="Add a page here">
                <rect
                  x={g.col * s + s * 0.08}
                  y={g.row * s + s * 0.08}
                  width={s * 0.84}
                  height={s * 0.84}
                  rx={s * 0.06}
                  fill="transparent"
                  stroke="#6A83A3"
                  strokeDasharray="4 4"
                  strokeWidth={LINE}
                  vectorEffect="non-scaling-stroke"
                  className="opacity-0 transition-opacity group-hover:opacity-100"
                />
                <text
                  x={g.col * s + s / 2}
                  y={g.row * s + s / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={s * 0.32}
                  fill="#6A83A3"
                  className="opacity-50 transition-opacity group-hover:opacity-100"
                >
                  +
                </text>
              </g>
            ))}

            {template.faces.map((f, i) => {
              const [cx, cy] = centroid(f.points);
              return (
                <g key={f.id} className="cursor-pointer" onClick={() => setSelected(f.id)}>
                  <polygon points={pts(f.points)} fill={f.id === selected ? "#CFD9E4" : "#FFFFFF"} className="transition-colors hover:fill-[#E8EEF4]" />
                  <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={s * 0.22} fill="#6E6B67" pointerEvents="none" style={{ fontFamily: "var(--font-swanky)" }}>
                    {i + 1}
                  </text>
                  {f.id === net.root && (
                    <text x={cx} y={cy + s * 0.24} textAnchor="middle" fontSize={s * 0.13} fill="#6A83A3" pointerEvents="none" style={{ fontFamily: "var(--font-swanky)" }}>
                      base
                    </text>
                  )}
                </g>
              );
            })}

            {edges.map((e) => (
              <g key={`e${e.face}${e.edge}`}>
                <line
                  x1={e.a[0]}
                  y1={e.a[1]}
                  x2={e.b[0]}
                  y2={e.b[1]}
                  stroke={e.kind === "fold" ? "#6A83A3" : "#3A3836"}
                  strokeDasharray={e.kind === "fold" ? "5 4" : undefined}
                  strokeWidth={LINE}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
                {e.kind !== "fold" && (
                  <line
                    x1={e.a[0]}
                    y1={e.a[1]}
                    x2={e.b[0]}
                    y2={e.b[1]}
                    stroke="#EFD58A"
                    strokeWidth={10}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    className="cursor-pointer opacity-0 transition-opacity hover:opacity-80"
                    onClick={() => toggleTab(e.face, e.edge)}
                    data-tip={e.kind === "tab" ? "Remove glue tab" : "Add glue tab"}
                  />
                )}
              </g>
            ))}

            {cell && selected && facesById.get(selected) && (
              <polygon
                points={pts(facesById.get(selected)!.points)}
                fill="none"
                stroke="#6A83A3"
                strokeWidth={LINE * 1.5}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            )}
          </svg>
        </section>

        <div className="flex flex-col justify-between gap-5 lg:min-h-0">
          <aside aria-labelledby="editor-folded-title" className={`${panel} px-5 pb-6 pt-4`}>
            <h2 id="editor-folded-title" className={title}>
              Folded
            </h2>
            <div
              className="relative"
              onPointerDownCapture={(e) => {
                if ((e.target as Element).closest("svg")) setTurned(true);
              }}
            >
              <FoldViewer
                net={template}
                design={previewDesign}
                idPrefix="editor-3d"
                selected={selected}
                onSelect={setSelected}
                className={foldViewer}
              />
              {!turned && <TurnHint />}
            </div>
          </aside>
          <div className={`flex items-center justify-end gap-4 whitespace-nowrap ${text}`}>
            <button type="button" className="text-ink-soft transition-colors hover:text-dusk" onClick={() => (setNet(cubeCustomNet()), setSelected(null))}>
              Start from a cube
            </button>
            <button type="button" className="text-ink-soft transition-colors hover:text-dusk" onClick={() => (setNet(emptyCustomNet()), setSelected(null))}>
              Clear
            </button>
            <button
              type="button"
              className={nextPill}
              onClick={() => {
                setNet(net);
                router.push("/craft/custom");
              }}
            >
              Craft it
              <DrawnArrow />
            </button>
          </div>
        </div>
      </main>

      {toast && (
        <div role="status" className={`fixed bottom-6 left-1/2 z-10 -translate-x-1/2 rounded-full bg-ink px-5 py-2 text-paper shadow-lg ${text}`}>
          {toast}
        </div>
      )}
    </div>
  );
}
