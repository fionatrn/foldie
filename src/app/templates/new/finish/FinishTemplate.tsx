"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { appGrid, appPage, backPill, foldViewer, nextPill, outlinePill, panel, text, title } from "@/components/appStyles";
import { SaveIcon } from "@/components/SaveIcon";
import { ButtonLink } from "@/components/Button";
import { DrawnArrow } from "@/components/DrawnArrow";
import { FoldViewer } from "@/components/net/FoldViewer";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import { textOn, type Design } from "@/lib/design";
import { finishFrom, innerCuts, keepCustomNet, loadCustomNet, savedSlug, slotsOf, type CutSides } from "@/lib/finish";
import { ICON_LINE, LINE } from "@/lib/line";
import { artFrame, bounds, centroid, classifyEdges, edgeParts, flapDepth, flapPolygons, netBounds, pageHeight, tabOf, tabPolygon, tabSides, type Face, type NetTemplate, type Tab, type Vec2 } from "@/lib/net";
import { customToTemplate, newId, withParts, type CustomNet } from "@/lib/templates";
import { useHistory } from "@/lib/useHistory";
import { newWindow, towards, windowPath, type Window } from "@/lib/windows";
import { NUMBER } from "../NetStage";
import { AddWindowIcon, WindowBar, WindowHandles, type WindowDrag } from "./WindowTools";
import { AddFlapButton, EdgeBar, FlapBar, type FlapChoice } from "./EdgeTools";
import { AddLineIcon, KIND_NAME, LineBar, LineHandles, type LineDrag } from "./LineTools";
import { shapedPages, type EdgeProfile, type EdgeShape } from "@/lib/edges";
import { slotOutline, withLocks } from "@/lib/flaps";
import { halfMoonLock } from "@/lib/moons";
import { keepOn, LINE_STYLE, moveOn, newLine, type InnerLine } from "@/lib/lines";
import { freeHand, MIDDLE_SNAP, snapAngle, snapEnd, snapMiddle } from "@/lib/snap";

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
/** How large (px) the round buttons on the net show, and their icons: as the buttons and icons of the design page's bars. */
const KNOB = 42;
const KNOB_ICON = 27;
/** The icon's line on a filled button: the paper's colour. */
const ON_FILL = "#F8F4EF";
/** The smallest a window can be made, in mm each way. */
const WINDOW_MIN = 4;
/** How far (mm) a pasted window sits from the one it was copied from, and an arrow key moves one (with shift, five times as far). */
const NUDGE = 1;
const PASTE_OFFSET = 5;
/** The round buttons over the page picked. */
const addButton =
  "pointer-events-auto grid size-[46px] place-items-center rounded-full bg-white text-ink shadow-[0_8px_24px_-6px_rgba(58,56,54,0.22)] transition-[color,scale] hover:scale-105 hover:text-dusk motion-safe:animate-[pop_160ms_ease-out]";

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
  /** All that is chosen here, kept together so each change is one step to undo. */
  const { value: made, change, undo, redo } = useHistory(() => finishFrom(net));
  const { tabs, sides, windows, lines, profiles } = made;
  /** Counts drags and arrow keys held down, so each undoes as one. */
  const runs = useRef(0);
  const setTabs = (next: (ts: Tab[]) => Tab[], group?: string) => change((m) => ({ ...m, tabs: next(m.tabs) }), group);
  const setSides = (next: CutSides) => change((m) => ({ ...m, sides: next }));
  const setWindows = (next: (ws: Window[]) => Window[], group?: string) => change((m) => ({ ...m, windows: next(m.windows) }), group);
  const setLines = (next: (ls: InnerLine[]) => InnerLine[], group?: string) => change((m) => ({ ...m, lines: next(m.lines) }), group);
  const setProfiles = (next: (ps: EdgeShape[]) => EdgeShape[]) => change((m) => ({ ...m, profiles: next(m.profiles) }));
  /** The edge, tab or cut under the pointer (or keyboard focus): what it can do shows right there. */
  const [hover, setHover] = useState<string | null>(null);
  const [turned, setTurned] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  /** The line picked: its bar and end handles show. */
  const [pickedLineId, setPickedLine] = useState<string | null>(null);
  /** The edge picked, as "face:edge": its bar shows. */
  const [pickedEdge, setPickedEdge] = useState<string | null>(null);
  /** The page picked: a window can be added to it. */
  const [page, setPage] = useState<string | null>(null);
  /** The window picked: its bar and handles show. */
  const [picked, setPicked] = useState<string | null>(null);
  /** The stage's size in px, to set the bars over the page picked. */
  const [size, setSize] = useState<Vec2>([0, 0]);
  const copied = useRef<Window | InnerLine | null>(null);
  /** Screen pixels to a millimetre of the net, so the buttons on a cut keep their size whatever the zoom. */
  const [px, setPx] = useState(4);
  const stage = useRef<SVGSVGElement>(null);

  const cuts = innerCuts(shapeOnly);
  const template = withLocks<NetTemplate>({ ...withParts(shapeOnly, net), tabs, slots: slotsOf(cuts, sides), windows, lines, profiles });
  const shaped = shapedPages(template);
  const edges = classifyEdges(template);
  const faces = new Map(template.faces.map((f) => [f.id, f]));
  const sideOf = (key: string) => {
    const c = cuts.find((x) => x.key === key)!;
    return key in sides ? sides[key] : c.side;
  };
  const profileOf = (face: string, edge: number): EdgeProfile => profiles.find((p) => p.face === face && p.edge === edge)?.profile ?? "straight";
  const setProfile = (face: string, edge: number, profile: EdgeProfile) =>
    setProfiles((ps) => [...ps.filter((p) => !(p.face === face && p.edge === edge)), ...(profile === "straight" ? [] : [{ face, edge, profile }])]);
  /** Picks edge `edge` of page `face` on its own, its page let go: its bar shows over it. */
  const pickEdge = (face: string, edge: number) => {
    setPickedEdge(`${face}:${edge}`);
    setPage(null);
    setPicked(null);
    setPickedLine(null);
  };
  /** Puts flap `kind` on edge `edge` of page `face`, or takes its flap away; a depth of its own only where given. */
  const setFlap = (face: string, edge: number, kind: FlapChoice | "none", depth?: number) =>
    setTabs((ts) => {
      const rest = ts.filter((t) => !(t.face === face && t.edge === edge));
      if (kind === "none") return rest;
      return [...rest, { face, edge, ...(kind !== "glue" && { kind }), ...(depth && { depth }) }];
    });
  /** Changes the flap on edge `edge` of page `face`, its kind kept; a field set to undefined is dropped. */
  const changeTab = (face: string, edge: number, to: Partial<Tab>, group?: string) =>
    setTabs((ts) =>
      ts.map((t) => {
        if (t.face !== face || t.edge !== edge) return t;
        const next: Tab = { ...t, ...to };
        for (const k of Object.keys(next) as (keyof Tab)[]) if (next[k] === undefined) delete next[k];
        return next;
      }),
      group,
    );
  const toggleTab = (face: string, edge: number) =>
    setFlap(face, edge, template.tabs.some((t) => t.face === face && t.edge === edge) ? "none" : "glue");
  /** Whether edge `edge` of page `face` has a half-moon lock: cut like any free edge, the lock just inside it. */
  const isMoon = (face: string, edge: number) => template.tabs.some((t) => t.kind === "moon" && t.face === face && t.edge === edge);

  /** Whether edge `edge` of page `face` carries a flap of a snap-lock: its four belong together, and are put on and taken off in the editor. */
  const isSnap = (face: string, edge: number) => template.tabs.some((t) => t.kind === "snap" && t.face === face && t.edge === edge);

  /** Keeps the template among the user's own; hands back its slug, or null where storage is full. */
  const save = () => {
    // The template's tabs: a lock that no longer lies on another page is not kept.
    const kept = keepCustomNet(net, { tabs: template.tabs, sides, windows, lines, profiles });
    if (!kept) {
      setToast("No room left to save it in this browser");
      window.setTimeout(() => setToast(null), 2600);
      return null;
    }
    return savedSlug(kept.id!);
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
      setSize([width, height]);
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

  /** Where something whose middle is moved to `at` on `face` comes to lie: on the page's own middle when near it. */
  const settle = (at: Vec2, face: Face, free: boolean) => {
    const { cx, cy } = artFrame(face);
    return snapMiddle(at, [cx, cy], MIDDLE_SNAP / px, free);
  };

  // ---- Windows: added to the page picked, moved, turned and sized as a sticker is, kept inside the page's margin.
  const pickedWin = windows.find((w) => w.id === picked) ?? null;
  /** The window as `next` asks, as far as it gets before leaving its page's margin. */
  const reshape = (id: string, next: (w: Window) => Window, group?: string) =>
    setWindows((ws) => ws.map((w) => (w.id === id ? towards(w, next(w), faces.get(w.face)!) : w)), group);
  const pick = (w: Window | null) => {
    setPicked(w?.id ?? null);
    if (w) {
      setPage(w.face);
      setPickedLine(null);
      setPickedEdge(null);
    }
  };

  // ---- Lines: drawn across the page picked, their ends dragged, kept inside the page's margin.
  const pickedLine = lines.find((l) => l.id === pickedLineId) ?? null;
  const pickLine = (l: InnerLine | null) => {
    setPickedLine(l?.id ?? null);
    if (l) {
      setPage(l.face);
      setPicked(null);
      setPickedEdge(null);
    }
  };
  const changeLine = (id: string, next: (l: InnerLine) => InnerLine, group?: string) => setLines((ls) => ls.map((l) => (l.id === id ? next(l) : l)), group);
  const addLine = (faceId: string, like?: InnerLine) => {
    const face = faces.get(faceId);
    if (!face) return;
    const id = newId("l");
    let made = newLine(face, id);
    if (like && like.face === faceId) made = moveOn({ ...like, id }, PASTE_OFFSET, PASTE_OFFSET, face);
    else if (like) made = { ...made, kind: like.kind };
    setLines((ls) => [...ls, made]);
    pickLine(made);
  };
  const deleteLine = (id: string) => {
    setLines((ls) => ls.filter((l) => l.id !== id));
    setPickedLine(null);
  };
  const dragLine = (e: React.PointerEvent, l: InnerLine, mode: LineDrag) => {
    e.stopPropagation();
    pickLine(l);
    const from = toNet(e);
    const face = faces.get(l.face);
    if (!from || !face) return;
    const group = `drag:${++runs.current}`;
    const move = (ev: PointerEvent) => {
      const p = toNet(ev);
      if (!p) return;
      const free = freeHand(ev);
      changeLine(l.id, () => {
        if (mode !== "move") return keepOn({ ...l, [mode]: snapEnd(mode === "a" ? l.b : l.a, p, free) }, face);
        const [x, y] = mid([l.a, l.b]);
        const to = settle([x + p[0] - from[0], y + p[1] - from[1]], face, free);
        return moveOn(l, to[0] - x, to[1] - y, face);
      }, group);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const addWindow = (faceId: string, like?: Window) => {
    const face = faces.get(faceId);
    if (!face) return;
    const id = newId("w");
    let made = newWindow(face, id);
    if (like && like.face === faceId) {
      // A copy on its own page sits a little off the original, as far as the page lets it.
      made = towards({ ...like, id }, { ...like, id, x: like.x + PASTE_OFFSET, y: like.y + PASTE_OFFSET }, face);
    } else if (like) {
      // On another page: in its middle, as big as the original where that fits.
      const want = { ...like, id, face: faceId, x: made.x, y: made.y };
      made = towards({ ...want, w: 0, h: 0 }, want, face);
    }
    setWindows((ws) => [...ws, made]);
    pick(made);
  };
  const deleteWindow = (id: string) => {
    setWindows((ws) => ws.filter((w) => w.id !== id));
    setPicked(null);
  };

  /** A pointer on the screen, in the net's mm. */
  const toNet = (e: { clientX: number; clientY: number }): Vec2 | null => {
    const m = stage.current?.getScreenCTM?.();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [p.x, p.y];
  };
  const startDrag = (e: React.PointerEvent, win: Window, mode: WindowDrag) => {
    e.stopPropagation();
    pick(win);
    const from = toNet(e);
    if (!from) return;
    const group = `drag:${++runs.current}`;
    const s = win;
    const move = (ev: PointerEvent) => {
      const p = toNet(ev);
      if (!p) return;
      const local = (q: Vec2): Vec2 => {
        const a = (-s.rotate * Math.PI) / 180;
        const [dx, dy] = [q[0] - s.x, q[1] - s.y];
        return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
      };
      reshape(s.id, () => {
        if (mode === "move") {
          const [x, y] = settle([s.x + p[0] - from[0], s.y + p[1] - from[1]], faces.get(s.face)!, freeHand(ev));
          return { ...s, x, y };
        }
        if (mode === "turn") return { ...s, rotate: snapAngle((Math.atan2(p[1] - s.y, p[0] - s.x) * 180) / Math.PI + 90, freeHand(ev)) };
        if (mode === "resize") {
          const k = Math.hypot(p[0] - s.x, p[1] - s.y) / Math.max(Math.hypot(from[0] - s.x, from[1] - s.y), 1e-6);
          const grow = Math.max(k, WINDOW_MIN / Math.min(s.w, s.h));
          return { ...s, w: s.w * grow, h: s.h * grow };
        }
        if (mode === "width") return { ...s, w: Math.max(WINDOW_MIN, Math.abs(local(p)[0]) * 2) };
        return { ...s, h: Math.max(WINDOW_MIN, Math.abs(local(p)[1]) * 2) };
      }, group);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // Ctrl/⌘ + Z undoes the last change, Ctrl/⌘ + Shift + Z or Ctrl + Y brings it back.
  // Keys for the window picked: Delete takes it away, arrows move it, Escape lets go; Ctrl/⌘ + C and V copy it.
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement | null)?.closest?.("input, textarea, [contenteditable='true']")) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && !e.altKey && (k === "z" || (k === "y" && !e.shiftKey))) {
      e.preventDefault();
      const to = k === "z" && !e.shiftKey ? undo() : redo();
      // The window or line picked may not be there any more.
      if (to && !to.windows.some((w) => w.id === picked)) setPicked(null);
      if (to && !to.lines.some((l) => l.id === pickedLineId)) setPickedLine(null);
    } else if (mod && k === "c" && (pickedWin || pickedLine)) {
      copied.current = pickedWin ?? pickedLine;
      e.preventDefault();
    } else if (mod && k === "v" && copied.current) {
      const c = copied.current;
      if ("kind" in c) addLine(page ?? c.face, c);
      else addWindow(page ?? c.face, c);
      e.preventDefault();
    } else if (!mod && pickedLine && (e.key === "Delete" || e.key === "Backspace")) {
      deleteLine(pickedLine.id);
      e.preventDefault();
    } else if (!mod && pickedLine && e.key.startsWith("Arrow")) {
      const step = e.shiftKey ? NUDGE * 5 : NUDGE;
      if (!e.repeat) runs.current++;
      const [dx, dy] = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key] ?? [0, 0];
      changeLine(pickedLine.id, (l) => moveOn(l, dx, dy, faces.get(l.face)!), `nudge:${runs.current}`);
      e.preventDefault();
    } else if (!mod && pickedWin && (e.key === "Delete" || e.key === "Backspace")) {
      deleteWindow(pickedWin.id);
      e.preventDefault();
    } else if (!mod && pickedWin && e.key.startsWith("Arrow")) {
      const step = e.shiftKey ? NUDGE * 5 : NUDGE;
      if (!e.repeat) runs.current++;
      const [dx, dy] = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key] ?? [0, 0];
      reshape(pickedWin.id, (w) => ({ ...w, x: w.x + dx, y: w.y + dy }), `nudge:${runs.current}`);
      e.preventDefault();
    } else if (e.key === "Escape" && (picked || pickedLineId || pickedEdge || page)) {
      setPicked(null);
      setPickedLine(null);
      setPickedEdge(null);
      setPage(null);
    }
  };
  // Listened for afresh each render, so the keys always act on the windows as they are now.
  useEffect(() => {
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  /**
   * Where the bars over the page or edge picked sit on the stage, in px: centred over the page, or the edge's middle,
   * above the whole net, as in Figma.
   */
  const barAt = (() => {
    const edge = pickedEdge ? edges.find((e) => `${e.face}:${e.edge}` === pickedEdge) : null;
    const f = page ? faces.get(page) : null;
    if (!f && !edge) return null;
    // Not measured yet: over the middle of the stage.
    if (!size[0]) return { left: "50%", top: 0 };
    const x = edge ? (edge.a[0] + edge.b[0]) / 2 : (() => {
      const fb = bounds(f!.points);
      return fb.minX + fb.w / 2;
    })();
    const [ox, oy] = [(size[0] - vb[2] * px) / 2, (size[1] - vb[3] * px) / 2];
    return { left: ox + (x - vb[0]) * px, top: Math.max(0, oy + (b.minY - vb[1]) * px - 58) };
  })();

  const previewDesign: Design = Object.fromEntries(
    template.faces.map((face, i) => [face.id, { fill: "#FFFFFF", pattern: "none", elements: [{ ...textOn(face, String(i + 1), `${face.id}-n`), color: NUMBER }] }]),
  );

  return (
    <div className={`${appPage} max-lg:h-page max-lg:max-h-page max-lg:overflow-hidden`}>
      <SiteHeader tone="fold-blue">
        {/* Step 2 does what "Design it" does: keep the template, then design on it. */}
        <Steps
          current={0}
          hrefs={["/templates", "/design"]}
          onStep={(i, e) => {
            if (i !== 1) return;
            e.preventDefault();
            const slug = save();
            if (slug) router.push(`/design/new/${slug}`);
          }}
        />
      </SiteHeader>

      <main className={`${appGrid} relative max-lg:flex max-lg:min-h-0 max-lg:flex-col max-sm:gap-4 max-sm:px-5 max-sm:pb-5 lg:grid-cols-[minmax(0,1fr)_300px]! xl:grid-cols-[minmax(0,1fr)_340px]!`}>
        <section className="flex min-h-0 flex-1 flex-col" aria-label="Finished net">
          <h1 className={`${title} truncate px-2 pb-1.5 -mb-1.5 max-lg:pr-14 max-lg:pl-0 `}>{net.name}</h1>
          <div className="relative flex min-h-0 flex-1 flex-col">
            <svg
              ref={stage}
              viewBox={vb.join(" ")}
              className="min-h-0 w-full flex-1 select-none"
              aria-label={`${net.name}, flat`}
              onPointerDown={(e) => {
                // A click beside the net lets go of the page and window picked.
                if (e.target === e.currentTarget) {
                  setPage(null);
                  setPicked(null);
                  setPickedLine(null);
                  setPickedEdge(null);
                }
              }}
            >
              {/* Glue tabs, and the one a bare cut edge would get under the pointer: beneath the pages, which hide them where they overlap. */}
              {edges
                .filter((e) => e.kind !== "fold")
                .map((e) => {
                  const k = edgeKey(e.face, e.edge);
                  const on = hover === k;
                  const has = e.kind === "tab";
                  if (!has && (!on || isMoon(e.face, e.edge))) return null;
                  const pieces = has ? flapPolygons(faces.get(e.face)!, tabOf(template, e), e.a, e.b) : [tabPolygon(faces.get(e.face)!, e.a, e.b)];
                  return (
                    <g
                      key={`tab-${k}`}
                      data-flap={has ? `${e.face}:${e.edge}` : undefined}
                      data-kind={has ? (tabOf(template, e).kind ?? "glue") : undefined}
                      {...(!isSnap(e.face, e.edge) && {
                        className: "cursor-pointer",
                        onPointerEnter: () => setHover(k),
                        onPointerLeave: () => setHover((h) => (h === k ? null : h)),
                        onPointerDown: () => toggleTab(e.face, e.edge),
                      })}
                    >
                      {pieces.map((tab, i) => (
                        <g key={i}>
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
                      ))}
                    </g>
                  );
                })}

              {/* Pages, numbered as in the editor. */}
              {template.faces.map((face, i) => {
                const c = centroid(face.points);
                const fb = netBounds({ faces: [face], tabs: [] });
                const on = page === face.id;
                const choose = () => {
                  setPage(face.id);
                  setPicked(null);
                  setPickedLine(null);
                  setPickedEdge(null);
                };
                return (
                  <g
                    key={face.id}
                    role="button"
                    aria-label={`Page ${i + 1}`}
                    aria-pressed={on}
                    tabIndex={0}
                    className="cursor-pointer outline-none"
                    onPointerDown={choose}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" && e.key !== " ") return;
                      e.preventDefault();
                      choose();
                    }}
                  >
                    <polygon points={pts(shaped.get(face.id)?.outline ?? face.points)} fill={on ? ADD_FILL : "#FFFFFF"} />
                    <text x={c[0]} y={c[1]} fontSize={Math.min(fb.w, fb.h) * 0.28} textAnchor="middle" dominantBaseline="central" fill={NUMBER} className="pointer-events-none font-display" opacity={0.5}>
                      {i + 1}
                    </text>
                  </g>
                );
              })}

              {/* Windows: holes in their pages, so the paper under the net shows through. */}
              {windows.map((w) => (
                <path
                  key={w.id}
                  role="button"
                  aria-label={`Window on page ${pageNo(w.face)}`}
                  aria-pressed={picked === w.id}
                  data-window={w.id}
                  data-shape={w.shape}
                  tabIndex={0}
                  d={windowPath(w)}
                  fill="#F8F4EF"
                  stroke={INK}
                  strokeLinejoin="round"
                  className="cursor-move outline-none"
                  onPointerDown={(e) => startDrag(e, w, "move")}
                  onFocus={() => pick(w)}
                  {...line}
                />
              ))}

              {/* Lines inside pages, each in its own style; a wide band under it to catch the pointer. */}
              {lines.map((l) => {
                const style = LINE_STYLE[l.kind];
                const xy = { x1: l.a[0], y1: l.a[1], x2: l.b[0], y2: l.b[1] };
                return (
                  <g key={l.id} className="cursor-move" onPointerDown={(e) => dragLine(e, l, "move")}>
                    <line {...xy} {...hit} />
                    <line
                      {...xy}
                      role="button"
                      aria-label={`${KIND_NAME[l.kind]} on page ${pageNo(l.face)}`}
                      aria-pressed={pickedLineId === l.id}
                      data-line={l.id}
                      data-kind={l.kind}
                      tabIndex={0}
                      onFocus={() => pickLine(l)}
                      stroke={INK}
                      strokeDasharray={style.screen ?? undefined}
                      strokeLinecap="round"
                      className="outline-none"
                      {...line}
                    />
                  </g>
                );
              })}

              {/* Folds, dashed. */}
              {edges
                .filter((e) => e.kind === "fold")
                .map((e) => (
                  <line key={edgeKey(e.face, e.edge)} x1={e.a[0]} y1={e.a[1]} x2={e.b[0]} y2={e.b[1]} stroke={DUSK} strokeDasharray="5 4" strokeLinecap="round" {...line} />
                ))}

              {/* Cut edges, over the pages: a click picks the edge, its bar showing its shapes; on hover, a button to add the glue tab or take it away. */}
              {edges
                .filter((e) => e.kind !== "fold")
                .map((e) => {
                  const k = edgeKey(e.face, e.edge);
                  const on = hover === k;
                  const has = e.kind === "tab";
                  const xy = { x1: e.a[0], y1: e.a[1], x2: e.b[0], y2: e.b[1] };
                  if (isSnap(e.face, e.edge)) return <line key={k} data-edge={`${e.face}:${e.edge}`} {...xy} stroke={DUSK} strokeDasharray="5 4" strokeLinecap="round" {...line} />;
                  const moon = isMoon(e.face, e.edge);
                  const tab = on ? (has ? flapPolygons(faces.get(e.face)!, tabOf(template, e), e.a, e.b)[0] : tabPolygon(faces.get(e.face)!, e.a, e.b)) : null;
                  const flip = () => toggleTab(e.face, e.edge);
                  const choose = () => pickEdge(e.face, e.edge);
                  const run = !has ? shaped.get(e.face)?.runs[e.edge] : undefined;
                  const chosen = pickedEdge === `${e.face}:${e.edge}`;
                  return (
                    <g
                      key={k}
                      data-edge={`${e.face}:${e.edge}`}
                      data-profile={has ? undefined : profileOf(e.face, e.edge)}
                      aria-pressed={chosen}
                      {...live(k, `Page ${pageNo(e.face)}, edge ${e.edge + 1}`, choose, has || moon ? flip : undefined)}
                      onPointerDown={choose}
                    >
                      {tab &&
                        float(
                          k,
                          has
                            ? knob(centroid(tab), BIN, "Delete flap", flip, "delete")
                            : moon
                            ? knob(centroid(tab), BIN, "Delete lock", flip, "delete")
                            : // Added, the edge is picked too: its bar offers the other flaps and the depth.
                              knob(centroid(tab), PLUS, "Add flap", () => (flip(), choose()), "add"),
                        )}
                      {has && tabOf(template, e).kind === "lock" ? (
                        (() => {
                          // Folded along the lock tab's nubs only; cut between them.
                          const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
                          const at = (t: number) => [e.a[0] + ((e.b[0] - e.a[0]) * t) / len, e.a[1] + ((e.b[1] - e.a[1]) * t) / len];
                          const seg = (t0: number, t1: number) => ({ x1: at(t0)[0], y1: at(t0)[1], x2: at(t1)[0], y2: at(t1)[1] });
                          return edgeParts(tabOf(template, e), len).map((x) =>
                            x.fold ? (
                              <line key={x.from} {...seg(x.from, x.to)} stroke={on ? DEL : DUSK} strokeDasharray="5 4" strokeLinecap="round" {...line} />
                            ) : (
                              <line key={x.from} {...seg(x.from, x.to)} stroke={on ? DEL : INK} strokeLinecap="round" {...line} />
                            ),
                          );
                        })()
                      ) : has ? (
                        <line {...xy} stroke={on ? DEL : DUSK} strokeDasharray="5 4" strokeLinecap="round" {...line} />
                      ) : run && run.length > 2 ? (
                        <polyline points={pts(run)} fill="none" stroke={on || chosen ? ADD : INK} strokeLinejoin="round" strokeLinecap="round" {...line} />
                      ) : (
                        <line {...xy} stroke={on || chosen ? ADD : INK} strokeLinecap="round" {...line} />
                      )}
                      {/* The edge picked, marked on its own: a broad blue band along it. */}
                      {chosen && (
                        <polyline
                          points={pts(run && run.length > 2 ? run : [e.a, e.b])}
                          fill="none"
                          stroke={ADD}
                          strokeOpacity={0.45}
                          strokeWidth={LINE * 4}
                          vectorEffect="non-scaling-stroke"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          className="pointer-events-none"
                        />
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

              {/* Half-moons where a half-moon lock's slit lands: cut along the curve, folded along the straight side. */}
              {template.moons.map((m, i) => (
                <g key={`moon-${i}`} className="pointer-events-none">
                  <line x1={m.a[0]} y1={m.a[1]} x2={m.b[0]} y2={m.b[1]} stroke={DUSK} strokeDasharray="5 4" strokeLinecap="round" {...line} />
                  <polyline data-moon={m.face} points={pts(m.curve)} fill="none" stroke={INK} strokeLinejoin="round" strokeLinecap="round" {...line} />
                </g>
              ))}

              {/* Slots for lock tabs, where each comes to rest, and slits for half-moons: cut, as slits are. */}
              {template.locks.map((l, i) => (
                <polygon key={`lock-${i}`} data-lock={l.face} points={pts(slotOutline(l))} fill="#F8F4EF" stroke={INK} strokeLinejoin="round" className="pointer-events-none" {...line} />
              ))}

              {/* The page picked, outlined in blue. */}
              {page && faces.get(page) && (
                <polygon points={pts(shaped.get(page)?.outline ?? faces.get(page)!.points)} fill="none" stroke={DUSK} strokeLinejoin="round" className="pointer-events-none" strokeWidth={LINE * 1.4} vectorEffect="non-scaling-stroke" />
              )}

              {top}
              {pickedWin && <WindowHandles win={pickedWin} px={px} onDrag={(e, mode) => startDrag(e, pickedWin, mode)} />}
              {pickedLine && <LineHandles line={pickedLine} px={px} onDrag={(e, mode) => dragLine(e, pickedLine, mode)} />}
            </svg>
            {(page || pickedEdge) && barAt && (
              <div className="pointer-events-none absolute z-10 -translate-x-1/2" style={barAt}>
                {pickedEdge ? (
                  (() => {
                    const [f, n] = pickedEdge.split(":");
                    const edge = Number(n);
                    const at = edges.find((e) => e.face === f && e.edge === edge);
                    if (!at) return null;
                    const tab = template.tabs.find((t) => t.face === f && t.edge === edge);
                    const len = Math.hypot(at.b[0] - at.a[0], at.b[1] - at.a[1]);
                    if (tab?.kind === "snap") return null;
                    return tab ? (
                      <FlapBar
                        flap={(tab.kind as FlapChoice | undefined) ?? "glue"}
                        depth={flapDepth(tab, len, pageHeight(faces.get(f)!, at.a, at.b))}
                        onFlap={(kind) => setFlap(f, edge, kind)}
                        onDepth={(mm) => changeTab(f, edge, { depth: mm }, `depth:${pickedEdge}`)}
                        onMirror={() => changeTab(f, edge, tab.mirror ? { mirror: undefined } : { mirror: true })}
                        lock={tab.lock}
                        moon={!!halfMoonLock(template, tab)}
                        onLock={() => changeTab(f, edge, tab.lock ? { lock: undefined } : { lock: true })}
                        onDelete={() => setFlap(f, edge, "none")}
                      />
                    ) : (
                      <EdgeBar profile={profileOf(f, edge)} cut={at.kind === "cut"} onProfile={(p) => setProfile(f, edge, p)}>
                        {at.kind === "cut" && <AddFlapButton onAdd={() => setFlap(f, edge, "glue")} />}
                      </EdgeBar>
                    );
                  })()
                ) : pickedWin ? (
                  <WindowBar win={pickedWin} onShape={(shape) => reshape(pickedWin.id, (w) => ({ ...w, shape }))} onDelete={() => deleteWindow(pickedWin.id)} />
                ) : pickedLine ? (
                  <LineBar line={pickedLine} onKind={(kind) => changeLine(pickedLine.id, (l) => ({ ...l, kind }))} onDelete={() => deleteLine(pickedLine.id)} />
                ) : page ? (
                  <div className="flex gap-2">
                    <button type="button" aria-label="Add window" data-tip="Add window" onPointerDown={(e) => e.stopPropagation()} onClick={() => addWindow(page)} className={addButton}>
                      <AddWindowIcon />
                    </button>
                    <button type="button" aria-label="Add line" data-tip="Add line" onPointerDown={(e) => e.stopPropagation()} onClick={() => addLine(page)} className={addButton}>
                      <AddLineIcon />
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
          <div className="flex justify-start max-lg:absolute max-lg:bottom-5 max-lg:left-5 sm:max-lg:bottom-[38px] sm:max-lg:left-10">
            <Link href="/templates/new" aria-label="Change the net" className={backPill}>
              <DrawnArrow back />
              <span aria-hidden className="max-sm:hidden">Change the net</span>
            </Link>
          </div>
        </section>

        <div className="flex flex-col justify-between gap-5 max-lg:contents lg:min-h-0">
          <aside
            aria-labelledby="finish-folded-title"
            className={`${panel} px-5 pb-6 pt-4 max-sm:grid max-sm:grid-flow-row-dense max-sm:grid-cols-[110px_minmax(0,1fr)] max-sm:content-center max-sm:gap-x-5 max-sm:py-4 sm:max-lg:absolute sm:max-lg:right-10 sm:max-lg:top-[80px] sm:max-lg:z-10 sm:max-lg:w-[220px] sm:max-lg:pb-4`}
          >
            <h2 id="finish-folded-title" className={`${title} max-sm:col-start-2 max-sm:self-end sm:max-lg:text-[28px] sm:max-lg:leading-[34px]`}>
              Folded
            </h2>
            <div className="relative max-sm:contents" onPointerDownCapture={(e) => (e.target as Element).closest("svg") && setTurned(true)}>
              <FoldViewer
                net={template}
                design={previewDesign}
                idPrefix="finish-3d"
                className={`${foldViewer} max-sm:contents max-sm:[&>div:first-child]:col-start-1 max-sm:[&>div:first-child]:row-span-2 max-sm:[&>div:first-child]:row-start-1 max-sm:[&>label]:col-start-2 max-sm:[&>label]:mt-2! max-sm:[&>label]:self-start sm:max-lg:[&>div:first-child]:max-w-[150px] sm:max-lg:[&_label]:text-[17px]!`}
                label={`${net.name}, folded`}
              />
              {!turned && <TurnHint className="right-1 top-3 text-dusk max-lg:hidden" />}
            </div>
          </aside>

          <div className="flex items-center justify-end gap-3 max-lg:min-h-12">
            <button
              type="button"
              className={`${outlinePill} whitespace-nowrap max-lg:absolute max-lg:right-3 max-lg:top-0 max-sm:top-2 max-lg:size-11 max-sm:right-2 max-sm:size-10 max-sm:[&_svg]:size-6 max-lg:border-0! max-lg:bg-transparent max-lg:p-0! sm:max-lg:right-8 sm:max-lg:top-[22px]`}
              onClick={() => {
                const slug = save();
                if (slug) router.push(`/templates#${slug}`);
              }}
            >
              <span className="max-lg:sr-only">Save &amp; design later</span>
              <span aria-hidden className="lg:hidden">
                <SaveIcon />
              </span>
            </button>
            <button
              type="button"
              className={`${nextPill} whitespace-nowrap max-lg:h-12 max-sm:h-10 max-sm:shadow-[0_10px_24px_-8px_rgba(58,56,54,0.32)]`}
              onClick={() => {
                const slug = save();
                if (slug) router.push(`/design/new/${slug}`);
              }}
            >
              Design it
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

