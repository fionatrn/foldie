"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { appGrid, appPage, foldViewer, nextPill, outlinePill, panel, text, title } from "@/components/appStyles";
import { ButtonLink } from "@/components/Button";
import { DrawnArrow } from "@/components/DrawnArrow";
import { FoldViewer } from "@/components/net/FoldViewer";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import { CUSTOM_NET_KEY, textOn, type Design } from "@/lib/design";
import { getSaved, innerCuts, newSavedId, savedSlug, slotsOf, storeSaved, type CutSides } from "@/lib/finish";
import { ICON_LINE, LINE } from "@/lib/line";
import { autoTabs, centroid, classifyEdges, netBounds, tabPolygon, tabSides, type NetTemplate, type Tab, type Vec2 } from "@/lib/net";
import { customToTemplate, type CustomNet } from "@/lib/templates";
import { loadCustomNet } from "@/lib/useProject";
import { NUMBER } from "../NetStage";

const INK = "#3A3836";
const DUSK = "#6A83A3";
/** What a click adds: blue, as picked things in the editor. */
const ADD = DUSK;
const ADD_FILL = "#E7EDF3";
/** What a click takes away: pink. */
const DEL = "#D0607F";
const DEL_FILL = "#FBE9EC";

const BIN = <path d="M4.5 6.5h13M9 6.5V4.5h4v2M6.5 6.5l.8 11h7.4l.8-11" />;
const SWAP = <path d="M4.5 8.5h12l-3-3M17.5 13.5h-12l3 3" />;
const PLUS = <path d="M11 5.5v11M5.5 11h11" />;
/** How large (px) the round buttons on the net show, and their icons: as the buttons and icons of the craft page's bars. */
const KNOB = 42;
const KNOB_ICON = 27;
/** The icon's line on a filled button: the paper's colour. */
const ON_FILL = "#F8F4EF";

const shape = (n: CustomNet) => JSON.stringify([n.root, n.points, Object.entries(n.pages).map(([id, p]) => [id, p.corners, p.fold])]);

/** The tabs and cut sides to start from: those saved with this net if it has not changed since, else worked out afresh. */
function startFrom(net: CustomNet, template: NetTemplate): { tabs: Tab[]; sides: CutSides } {
  const saved = net.id ? getSaved(net.id) : null;
  if (saved && shape(saved.net) === shape(net)) return { tabs: saved.tabs, sides: saved.sides };
  return { tabs: autoTabs(template), sides: {} };
}

export function FinishTemplate() {
  const [net] = useState(() => loadCustomNet());
  if (!net) {
    return (
      <main className="grid flex-1 place-items-center p-10 text-center">
        <ButtonLink href="/templates/new" variant="primary">
          Create your own template
        </ButtonLink>
      </main>
    );
  }
  return <Finish net={net} />;
}

function Finish({ net }: { net: CustomNet }) {
  const router = useRouter();
  const shapeOnly = customToTemplate(net);
  const [start] = useState(() => startFrom(net, shapeOnly));
  const [tabs, setTabs] = useState<Tab[]>(start.tabs);
  const [sides, setSides] = useState<CutSides>(start.sides);
  /** The edge, tab or cut under the pointer (or keyboard focus): what it can do shows right there. */
  const [hover, setHover] = useState<string | null>(null);
  const [turned, setTurned] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  /** Screen pixels to a millimetre of the net, so the buttons on a cut keep their size whatever the zoom. */
  const [px, setPx] = useState(4);
  const stage = useRef<SVGSVGElement>(null);

  const cuts = innerCuts(shapeOnly);
  const template: NetTemplate = { ...shapeOnly, tabs, slots: slotsOf(cuts, sides) };
  const edges = classifyEdges(template);
  const faces = new Map(template.faces.map((f) => [f.id, f]));
  const sideOf = (key: string) => {
    const c = cuts.find((x) => x.key === key)!;
    return key in sides ? sides[key] : c.side;
  };
  const toggleTab = (face: string, edge: number) =>
    setTabs((ts) => (ts.some((t) => t.face === face && t.edge === edge) ? ts.filter((t) => !(t.face === face && t.edge === edge)) : [...ts, { face, edge }]));

  /** Keeps the template among the user's own; hands back its slug, or null where storage is full. */
  const save = () => {
    const id = net.id ?? newSavedId();
    const kept = { ...net, id };
    if (!storeSaved({ id, net: kept, tabs, sides, saved: Date.now() })) {
      setToast("No room left to save it in this browser");
      window.setTimeout(() => setToast(null), 2600);
      return null;
    }
    try {
      localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(kept));
      // What was already crafted on the net comes along, the first time.
      const from = localStorage.getItem("foldie:design:custom");
      const to = `foldie:design:${savedSlug(id)}`;
      if (from && !localStorage.getItem(to)) localStorage.setItem(to, from);
    } catch {
      /* the template is saved; the rest can wait */
    }
    return savedSlug(id);
  };

  // The flat net, fitted to the stage.
  const b = netBounds(template);
  const margin = Math.max(b.w, b.h) * 0.06 + 4;
  const vb = [b.minX - margin, b.minY - margin, b.w + margin * 2, b.h + margin * 2];
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setPx(Math.min(width / vb[2], height / vb[3]));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [vb[2], vb[3]]); // eslint-disable-line react-hooks/exhaustive-deps -- the view box's size is all that matters

  const line = { strokeWidth: LINE, vectorEffect: "non-scaling-stroke" as const };
  const hit = { strokeWidth: 16, vectorEffect: "non-scaling-stroke" as const, stroke: "transparent", strokeLinecap: "round" as const };
  const edgeKey = (face: string, edge: number) => `edge:${face}:${edge}`;
  const pts = (p: Vec2[]) => p.map((q) => q.join(",")).join(" ");
  const mid = ([a, c]: [Vec2, Vec2]): Vec2 => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
  const order = template.faces.map((f) => f.id);
  const pageNo = (id: string) => order.indexOf(id) + 1;

  /** Hover and keyboard focus alike show what a part can do; Enter does the first thing, Delete the taking away. */
  const live = (k: string, label: string, onEnter: () => void, onDelete?: () => void) => ({
    role: "button",
    tabIndex: 0,
    "aria-label": label,
    className: "cursor-pointer outline-none",
    onPointerEnter: () => setHover(k),
    onPointerLeave: () => setHover((h) => (h === k ? null : h)),
    onFocus: () => setHover(k),
    onBlur: () => setHover((h) => (h === k ? null : h)),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onEnter();
      } else if (onDelete && (e.key === "Delete" || e.key === "Backspace")) {
        e.preventDefault();
        onDelete();
      }
    },
  });

  /** A round button drawn on the net, KNOB px across whatever the zoom. */
  /** The buttons on the net, drawn last so nothing on the net covers them; over one, its part stays hovered. */
  const top: React.ReactNode[] = [];
  const float = (k: string, ...nodes: React.ReactNode[]) => {
    top.push(
      <g key={`top-${k}`} onPointerEnter={() => setHover(k)} onPointerLeave={() => setHover((h) => (h === k ? null : h))}>
        {nodes}
      </g>,
    );
    return null;
  };
  const knob = (at: Vec2, icon: React.ReactNode, tip: string, act: () => void, tone: "add" | "delete", dx = 0) => {
    const r = KNOB / 2 / px;
    const s = KNOB_ICON / px;
    const [x, y] = [at[0] + dx * r * 2.25, at[1]];
    return (
      <g key={tip} aria-hidden data-tip={tip} onPointerDown={(e) => (e.stopPropagation(), act())} className="[&:hover>circle]:fill-ink">
        {/* Dark grey under the pointer, as the way-on pills are. */}
        <circle cx={x} cy={y} r={r} fill={tone === "add" ? ADD : DEL} className="transition-[fill] duration-150" />
        <svg x={x - s / 2} y={y - s / 2} width={s} height={s} viewBox="0 0 22 22" overflow="visible" className="pointer-events-none">
          <g fill="none" stroke={ON_FILL} strokeWidth={ICON_LINE} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round">
            {icon}
          </g>
        </svg>
      </g>
    );
  };

  const previewDesign: Design = Object.fromEntries(
    template.faces.map((face, i) => [face.id, { fill: "#FFFFFF", pattern: "none", elements: [{ ...textOn(face, String(i + 1), `${face.id}-n`), color: NUMBER }] }]),
  );

  return (
    <div className={appPage}>
      <SiteHeader tone="fold-blue">
        <Steps current={0} hrefs={["/templates"]} />
      </SiteHeader>

      <main className={`${appGrid} relative lg:grid-cols-[minmax(0,1fr)_300px]! xl:grid-cols-[minmax(0,1fr)_340px]!`}>
        <section className="flex min-h-[440px] flex-col lg:min-h-0" aria-label="Finished net">
          <h1 className={`${title} truncate px-2`}>{net.name}</h1>
          <div className="relative flex min-h-0 flex-1 flex-col">
            <svg ref={stage} viewBox={vb.join(" ")} className="min-h-0 w-full flex-1 select-none" aria-label={`${net.name}, flat`}>
              {/* Glue tabs, and the one a bare cut edge would get under the pointer: beneath the pages, which hide them where they overlap. */}
              {edges
                .filter((e) => e.kind !== "fold")
                .map((e) => {
                  const k = edgeKey(e.face, e.edge);
                  const on = hover === k;
                  const has = e.kind === "tab";
                  if (!has && !on) return null;
                  const tab = tabPolygon(faces.get(e.face)!, e.a, e.b);
                  return (
                    <g
                      key={`tab-${k}`}
                      className="cursor-pointer"
                      onPointerEnter={() => setHover(k)}
                      onPointerLeave={() => setHover((h) => (h === k ? null : h))}
                      onPointerDown={() => toggleTab(e.face, e.edge)}
                    >
                      <polygon points={pts(tab)} fill={on ? (has ? DEL_FILL : ADD_FILL) : "#FFFFFF"} />
                      <polyline
                        points={pts(tabSides(tab))}
                        fill="none"
                        stroke={on ? (has ? DEL : ADD) : INK}
                        strokeDasharray={has ? undefined : "5 4"}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        {...line}
                      />
                    </g>
                  );
                })}

              {/* Pages, numbered as in the editor. */}
              {template.faces.map((face, i) => {
                const c = centroid(face.points);
                const fb = netBounds({ faces: [face], tabs: [] });
                return (
                  <g key={face.id}>
                    <polygon points={pts(face.points)} fill="#FFFFFF" />
                    <text x={c[0]} y={c[1]} fontSize={Math.min(fb.w, fb.h) * 0.28} textAnchor="middle" dominantBaseline="central" fill={NUMBER} className="pointer-events-none font-display" opacity={0.5}>
                      {i + 1}
                    </text>
                  </g>
                );
              })}

              {/* Folds, dashed. */}
              {edges
                .filter((e) => e.kind === "fold")
                .map((e) => (
                  <line key={edgeKey(e.face, e.edge)} x1={e.a[0]} y1={e.a[1]} x2={e.b[0]} y2={e.b[1]} stroke={DUSK} strokeDasharray="5 4" strokeLinecap="round" {...line} />
                ))}

              {/* Cut edges, over the pages: on hover, a button to add the glue tab or take it away; a click either way. */}
              {edges
                .filter((e) => e.kind !== "fold")
                .map((e) => {
                  const k = edgeKey(e.face, e.edge);
                  const on = hover === k;
                  const has = e.kind === "tab";
                  const xy = { x1: e.a[0], y1: e.a[1], x2: e.b[0], y2: e.b[1] };
                  const tab = on ? tabPolygon(faces.get(e.face)!, e.a, e.b) : null;
                  const flip = () => toggleTab(e.face, e.edge);
                  return (
                    <g
                      key={k}
                      data-edge={`${e.face}:${e.edge}`}
                      {...live(k, has ? `Delete glue tab, page ${pageNo(e.face)}` : `Add glue tab, page ${pageNo(e.face)}`, flip, has ? flip : undefined)}
                      onPointerDown={flip}
                    >
                      {tab && float(k, has ? knob(centroid(tab), BIN, "Delete glue tab", flip, "delete") : knob(centroid(tab), PLUS, "Add glue tab", flip, "add"))}
                      {has ? (
                        <line {...xy} stroke={on ? DEL : DUSK} strokeDasharray="5 4" strokeLinecap="round" {...line} />
                      ) : (
                        <line {...xy} stroke={on ? ADD : INK} strokeLinecap="round" {...line} />
                      )}
                      <line {...xy} {...hit} />
                    </g>
                  );
                })}

              {/* Cuts inside pages where another goes through. On hover: move it to the other page, or take it away.
                  Taken away, it waits faintly on both pages; a click on one puts it there. */}
              {cuts.map((c) => {
                const side = sideOf(c.key);
                if (side) {
                  const k = `cut:${c.key}`;
                  const on = hover === k;
                  const other = c.faces.find((f) => f !== side)!;
                  const [a, bb] = c.on[side];
                  const xy = { x1: a[0], y1: a[1], x2: bb[0], y2: bb[1] };
                  const move = () => setSides({ ...sides, [c.key]: other });
                  const drop = () => setSides({ ...sides, [c.key]: null });
                  return (
                    <g key={k} data-cut={c.key} {...live(k, `Cut on page ${pageNo(side)}: move to page ${pageNo(other)}`, move, drop)}>
                      {on && (
                        <line x1={c.on[other][0][0]} y1={c.on[other][0][1]} x2={c.on[other][1][0]} y2={c.on[other][1][1]} stroke={ADD} strokeDasharray="8 4" strokeLinecap="round" opacity={0.45} {...line} />
                      )}
                      <line {...xy} stroke={INK} strokeDasharray="8 4" strokeLinecap="round" {...line} />
                      <line {...xy} {...hit} />
                      {on &&
                        float(
                          k,
                          knob(mid(c.on[side]), SWAP, `Move to page ${pageNo(other)}`, move, "add", -0.5),
                          knob(mid(c.on[side]), BIN, "Delete cut", drop, "delete", 0.5),
                        )}
                    </g>
                  );
                }
                return c.faces.map((f) => {
                  const k = `ghost:${c.key}:${f}`;
                  const on = hover === k;
                  const [a, bb] = c.on[f];
                  const xy = { x1: a[0], y1: a[1], x2: bb[0], y2: bb[1] };
                  const put = () => setSides({ ...sides, [c.key]: f });
                  return (
                    <g key={k} {...live(k, `Add cut on page ${pageNo(f)}`, put)} onPointerDown={put}>
                      <line {...xy} stroke={on ? ADD : INK} strokeDasharray="8 4" strokeLinecap="round" opacity={on ? 1 : 0.3} {...line} />
                      <line {...xy} {...hit} />
                      {on && float(k, knob(mid(c.on[f]), PLUS, "Add cut", put, "add"))}
                    </g>
                  );
                });
              })}

              {top}
            </svg>
          </div>
          <div className="flex justify-start">
            <Link href="/templates/new" className={`${nextPill} whitespace-nowrap pl-[18px]! pr-5!`}>
              <DrawnArrow back />
              Change the net
            </Link>
          </div>
        </section>

        <div className="flex flex-col justify-between gap-5 lg:min-h-0">
          <aside aria-labelledby="finish-folded-title" className={`${panel} px-5 pb-6 pt-4`}>
            <h2 id="finish-folded-title" className={title}>
              Folded
            </h2>
            <div className="relative" onPointerDownCapture={(e) => (e.target as Element).closest("svg") && setTurned(true)}>
              <FoldViewer net={template} design={previewDesign} idPrefix="finish-3d" className={foldViewer} label={`${net.name}, folded`} />
              {!turned && <TurnHint />}
            </div>
          </aside>

          <div className="flex items-center justify-end gap-3">
            <button type="button" className={outlinePill} onClick={() => {
                const slug = save();
                if (slug) router.push(`/templates#${slug}`);
              }}>
              Save
            </button>
            <button
              type="button"
              className={`${nextPill} whitespace-nowrap`}
              onClick={() => {
                const slug = save();
                if (slug) router.push(`/craft/${slug}`);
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

