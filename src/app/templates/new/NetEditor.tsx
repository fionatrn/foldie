"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { StartOverDialog } from "@/app/design/StartOverDialog";
import { AmountPopup, barShell, Divider, Icon as BarIcon, toggle } from "@/app/design/TextBar";
import { deleteHover, appGrid, appPage, backPill, foldViewer, nextPill, panel, text, title } from "@/components/appStyles";
import { DrawnArrow } from "@/components/DrawnArrow";
import { EraserIcon } from "@/components/EraserIcon";
import { SaveIcon } from "@/components/SaveIcon";
import { FoldViewer } from "@/components/net/FoldViewer";
import { NetSvg } from "@/components/net/NetSvg";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import { iconStroke } from "@/lib/line";
import { SHARP } from "@/lib/corners";
import { CUSTOM_NET_KEY, textOn, type Design } from "@/lib/design";
import { boxesOf, boxOf, endCorners, gablePages, type BoxEnd, type ClosureKind } from "@/lib/boxes";
import { cartonPage, FRONT, wallPage, type BottomKind, type Carton, type TopKind } from "@/lib/cartons";
import { closureAt, endAt, facing, setClosure, settleClosures, turnClosure, turnsClosure, type EndRef } from "@/lib/closures";
import { classifyEdges, foldTree, seamEdges, tabOf } from "@/lib/net";
import { netLengths, sameLength, setEdgeLength } from "@/lib/lengths";
import { addObject, freeObject, objectOf, removeObject, resizeObject, setObjectEnd, turnObjectEnd, turnsEnd } from "@/lib/objects";
import { openingAt } from "@/lib/opening";
import { addPiece, holdStill, keepFolds, movePiece, netPieces, putPiece } from "@/lib/pieces";
import {
  cubeCustomNet,
  customToTemplate,
  emptyCustomNet,
  fullRound,
  growPage,
  insertCorner,
  NAME_MAX,
  TEMPLATE_DEFAULT,
  pagesAt,
  removeCorner,
  removePages,
  roundCorner,
  withParts,
  type CustomNet,
  type Page,
} from "@/lib/templates";
import { keepCustomNet, loadCustomNet } from "@/lib/finish";
import { AddMenu, type Addition } from "./AddMenu";
import { BOTTOMS, ClosureBar, SIDES, TOPS } from "./ClosureBar";
import { NetStage, NUMBER, PICKED, type Corner, type End, type Spot } from "./NetStage";

/** A field has the keys: the shortcuts here leave them to it. A slider needs only the arrows, so it is none. */
function isTyping() {
  const a = document.activeElement;
  return (a instanceof HTMLInputElement && a.type !== "range") || a instanceof HTMLTextAreaElement || (a instanceof HTMLElement && a.isContentEditable);
}

/** Round icon buttons, as in the design page. */
const round = "grid size-[42px] place-items-center rounded-full text-ink transition-colors hover:bg-[#E7EDF3] hover:text-dusk";

function Icon({ size = 22, grid = 22, children }: { size?: number; grid?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${grid} ${grid}`} fill="none" stroke="currentColor" strokeWidth={iconStroke(size, grid)} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

/** The bin, as on the design page's bar. */
const BIN = <path d="M4.5 6.5h13M9 6.5V4.5h4v2M6.5 6.5l.8 11h7.4l.8-11" />;

/** An object picked, and the end of it that is, if one. */
type ObjectPick = { id: string; end: "top" | "bottom" | null };

/** The end of object `o` that its page `page` closes; null for a wall. */
const endOfPage = (o: Carton, page: string): ObjectPick["end"] =>
  page === cartonPage(o.id, "bottom") ? "bottom" : [0, 1, 2, 3].some((k) => page === wallPage(o.id, k)) ? null : "top";

/** Changes kept to undo at most. */
const HISTORY = 80;

export function NetEditor() {
  const router = useRouter();
  const [net, setNetState] = useState<CustomNet>(() => loadCustomNet() ?? cubeCustomNet());
  /** The net as it is now, also between a change and the render it brings: a drag may change it twice in one go. */
  const netRef = useRef(net);
  /** The pages picked: a click picks one, Shift or Ctrl/⌘ + click adds or takes away. */
  const [picked, setPicked] = useState<string[]>(() => (objectOf(net, net.root) ? [] : [net.root]));
  /** The object picked: its pages are picked only all together. */
  const [objectPick, setObjectPick] = useState<ObjectPick | null>(() => {
    const o = objectOf(net, net.root);
    return o && { id: o.id, end: null };
  });
  /** The corner picked on a picked page, to take away with Delete. */
  const [corner, setCorner] = useState<string | null>(null);
  /** The corners picked or dragged so far, the last one first: a length typed for an edge moves the end that comes first here. */
  const lastCorners = useRef<string[]>([]);
  const touch = (point: string) => (lastCorners.current = [point, ...lastCorners.current.filter((p) => p !== point)]);
  /** The open edge picked, as "page:edge": the bar above then grows pages or corners on it. */
  const [edge, setEdge] = useState<string | null>(null);
  /** The end of a box picked where no page closes it, by an edge of one of its walls: open, or closed by a snap-lock. */
  const [endPick, setEndPick] = useState<EndRef | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  /** Asking whether to start over; focus goes back to the button that asked. */
  const [confirming, setConfirming] = useState(false);
  const startOverButton = useRef<HTMLButtonElement>(null);
  /** The preview on the right has been turned once, so the drag hint can go. */
  const [turned, setTurned] = useState(false);
  /** Phone and tablet: the net card opened large, and whether it is on its way shut. */
  const [netOpen, setNetOpen] = useState(false);
  const [netClosing, setNetClosing] = useState(false);
  const closeNet = () => {
    if (!netOpen) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setNetOpen(false);
    else {
      setNetClosing(true);
      // Gone once it has shrunk back (the close runs 200 ms), even if the animation never reports its end.
      window.setTimeout(() => (setNetOpen(false), setNetClosing(false)), 200);
    }
  };
  useEffect(() => {
    if (!netOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      closeNet();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  /** Earlier and undone nets, and the kind of the last change, so a drag or typing undoes as one. */
  const history = useRef<{ past: CustomNet[]; future: CustomNet[]; group: string | null }>({ past: [], future: [], group: null });

  /** The template the net was saved as from here: undone back to before the save, it stays that one. */
  const savedAs = useRef<string | null>(null);
  const keep = (change: CustomNet) => {
    const next = savedAs.current && !change.id ? { ...change, id: savedAs.current } : change;
    netRef.current = next;
    setNetState(next);
    try {
      localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(next));
    } catch {
      /* storage full: keep working in memory */
    }
  };
  /** On to finishing the net, which is read from storage there: one not changed yet is not in it. */
  const finish = () => {
    keep(netRef.current);
    router.push("/templates/new/finish");
  };
  /** A change made from the net as it is now; changes in one `group` undo as one. */
  const change = (make: (n: CustomNet) => CustomNet, group?: string) => {
    const was = netRef.current;
    const h = history.current;
    const before = h.group;
    if (!group || group !== h.group) h.past = [...h.past, was].slice(-HISTORY);
    h.future = [];
    h.group = group ?? null;
    const next = make(was);
    // A closure the walls no longer fitted is let go of now, not in the midst of a drag that may bring them back.
    const gone = group && group === before ? [] : (was.closures ?? []).filter((c) => !settleClosures(was).closures?.includes(c));
    keep(gone.length ? { ...next, closures: next.closures?.filter((c) => !gone.includes(c)) } : next);
  };
  const setNet = (next: CustomNet, group?: string) => change(() => next, group);

  /** A piece just added, hanging on the pointer until a click sets it down; Escape takes it away again. */
  const [placing, setPlacing] = useState<string | null>(null);
  const cancelPlacing = () => {
    const h = history.current;
    const was = h.past.at(-1);
    if (was) {
      h.past = h.past.slice(0, -1);
      h.group = null;
      keep(was);
    }
    setPlacing(null);
    setPicked([]);
    setObjectPick(null);
  };

  const flash = (msg: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  /** Just kept among the user's templates: the save button shows a tick for a moment. */
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<number | null>(null);
  const saveNet = () => {
    const kept = keepCustomNet(netRef.current);
    if (!kept) return flash("No room left to save it in this browser");
    savedAs.current = kept.id!;
    netRef.current = kept;
    setNetState(kept);
    if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
    setSaved(true);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1600);
  };

  const template = customToTemplate(net);
  const order = Object.keys(net.pages);
  const cells = picked.filter((id) => net.pages[id]);
  const one = cells.length === 1 ? cells[0] : null;

  const object = objectPick && (net.objects?.find((o) => o.id === objectPick.id) ?? null);
  const letGo = () => {
    setPicked([]);
    setObjectPick(null);
    setCorner(null);
    setEdge(null);
    setEndPick(null);
  };
  const pickObject = (id: string, end: ObjectPick["end"] = null) => {
    letGo();
    setObjectPick({ id, end });
  };
  const pick = (id: string, add: boolean) => {
    // A page of an object picks all of it; once it is, one that closes an end picks that end.
    const whole = objectOf(net, id);
    if (whole) return pickObject(whole.id, object === whole ? endOfPage(whole, id) : null);
    setObjectPick(null);
    setCorner(null);
    setEdge(null);
    setEndPick(null);
    if (add) setPicked(cells.includes(id) ? cells.filter((x) => x !== id) : [...cells, id]);
    else setPicked([id]);
  };

  /** The gables on boxes built by hand, each by its pages. */
  const gables = (net.closures ?? []).flatMap((c) => {
    const pages = c.kind === "gable" ? gablePages(template, c.page, c.edge) : null;
    return pages ? [{ ...c, ...pages, walls: endAt(net, c)!.edges.map((e) => e.face), all: [...pages.roofs, ...pages.handles, ...pages.sides] }] : [];
  });
  const removePicked = () => {
    if (!cells.length) return;
    // What a gable has on a wall goes with it, and its handle with the roof it hangs on.
    const gone = new Set(cells);
    for (const { roofs, handles, sides, walls } of gables) {
      [roofs[0], sides[0], roofs[1], sides[1]].forEach((id, i) => gone.has(walls[i]) && gone.add(id));
      roofs.forEach((id, i) => gone.has(id) && gone.add(handles[i]));
    }
    const next = keepFolds(net, removePages(net, [...gone]));
    if (!Object.keys(next.pages).length) return flash("A net needs at least one page");
    if (netPieces(customToTemplate(next)).length > netPieces(template).length) return flash("That would cut the net in two");
    setNet(next);
    setPicked([]);
  };
  const removePickedCorner = () => {
    if (!corner) return;
    const next = removeCorner(net, corner);
    if (typeof next === "string") return flash(next);
    setNet(next);
    setCorner(null);
  };
  const removeWhole = () => {
    if (!object) return;
    const next = removeObject(net, object.id);
    if (!Object.keys(next.pages).length) return flash("A net needs at least one page");
    setNet(next);
    setObjectPick(null);
  };
  // The box the picked part belongs to: four walls in a ring, its two ends marked while anything of it is picked.
  const touched = cells.at(-1) ?? edge?.slice(0, edge.lastIndexOf(":")) ?? (corner ? pagesAt(net, corner)[0] : endPick?.page);
  const box = touched && net.pages[touched] ? boxOf(template, touched) : null;
  const has = (at: EndRef) => (e: { face: string; edge: number }) => e.face === at.page && e.edge === at.edge;
  /** The pages that close an end: one, or all of a gable. */
  const coversOf = (e: BoxEnd) => (e.cover ? [e.cover] : (gables.find((g) => e.edges.some(has(g)))?.all ?? []));
  /** The end picked: on its own, or with the page that closes it. */
  const end = box?.ends.find((e) => (endPick ? e.edges.some(has(endPick)) : one && !corner && !edge && coversOf(e).includes(one))) ?? null;
  const endRef: EndRef | null = end && { page: end.edges[0].face, edge: end.edges[0].edge };
  const closure = endRef && closureAt(net, endRef);
  /** What the end picked can be closed with, by the way it faces. */
  // A gable or a mailer's lid goes on a box whose walls are all rectangles: not where they slant or bend.
  const whole = !!end && boxesOf(template).some((b) => b.ends.length === 2 && b.ends.some((e) => e.edges.some((x) => x.face === end.edges[0].face && x.edge === end.edges[0].edge)));
  const endChoices = (end ? { up: TOPS, down: BOTTOMS, side: SIDES }[facing(template, end)] : SIDES).filter((c) => whole || !["gable", "mailer"].includes(c.kind));
  /** Every end to draw something for: both ends of that box, and any with a snap-lock, which can be picked at any time. An object's are its own, below. */
  const builtEnds: End[] = [
    ...(box?.ends ?? []),
    ...(net.closures ?? []).flatMap((c) => {
      const e = c.kind === "snap" && !objectOf(net, c.page) && endAt(net, c);
      return e && closureAt(net, c) && !box?.ends.some((x) => x.edges.some(has(c))) ? [e] : [];
    }),
  ].map((e) => ({
    key: `${e.edges[0].face}:${e.edges[0].edge}`,
    edges: e.edges.map((x) => `${x.face}:${x.edge}`),
    covers: coversOf(e),
    corners: endCorners(e),
    marked: !!box?.ends.includes(e),
    picked: e === end,
  }));
  /** An object's own ends, marked while it is picked. */
  const objectEnds: End[] = object
    ? (["top", "bottom"] as const).map((which) => {
        // Its walls' corners run clockwise from the top left, seen from outside.
        const edges = [0, 1, 2, 3].map((k) => ({ face: wallPage(object.id, k), edge: which === "top" ? 0 : 2 }));
        return {
          key: `${object.id}|${which}`,
          edges: edges.map((e) => `${e.face}:${e.edge}`),
          covers: order.filter((id) => objectOf(net, id) === object && endOfPage(object, id) === which),
          corners: edges.map((e) => ({ face: e.face, at: net.points[net.pages[e.face].corners[which === "top" ? 0 : 3]] })),
          marked: true,
          picked: objectPick!.end === which,
        };
      })
    : [];
  const ends = [...builtEnds, ...objectEnds];
  /** What closes the end picked stands open meanwhile, so it shows where it hangs. */
  const pickedEnd = endRef ?? (object && objectPick!.end ? { page: wallPage(object.id, FRONT), edge: objectPick!.end === "top" ? 0 : 2 } : null);
  /** The end changed as `made` says, and picked still: with its page where one closes it now. */
  const closeEnd = (at: EndRef, made: CustomNet | string) => {
    if (typeof made === "string") return flash(made);
    setNet(made);
    const cover = endAt(made, at)?.cover ?? null;
    setPicked(cover ? [cover] : []);
    setEndPick(cover ? null : at);
    setCorner(null);
    setEdge(null);
  };
  /** What closes the picked end of the object, taken away; the end stays picked, to be closed again. */
  const objectEnd = object && objectPick!.end;
  const endIsOpen = !!objectEnd && object[objectEnd].kind === "open";
  const removeObjectEnd = () => {
    if (!object || !objectEnd || endIsOpen) return;
    setNet(objectEnd === "top" ? setObjectEnd(net, object.id, "top", "open") : setObjectEnd(net, object.id, "bottom", "open"));
  };
  /** What the bin takes off an end picked on its own: what closes it other than a page. */
  const bin = closure === "snap" ? "snap-lock" : closure === "gable" ? "gable" : null;
  const removeClosure = () => endRef && closeEnd(endRef, setClosure(net, endRef, null));

  const remove = () => (objectEnd ? removeObjectEnd() : object ? removeWhole() : corner ? removePickedCorner() : cells.length ? removePicked() : removeClosure());

  /** How round the picked corner can be (0: not at all, pages meet there) and how round it is. */
  const full = corner ? fullRound(net, corner) : 0;
  const radius = (corner && net.rounds?.[corner]) || 0;
  /** Round the picked corner `r` mm; drags in one `group` undo as one. */
  const setRadius = (point: string, r: number, group?: string) =>
    change((n) => {
      const next = roundCorner(n, point, r);
      return typeof next === "string" ? n : next;
    }, group);
  /** The corner whose radius is open under the bar; another one picked starts closed. */
  const [radiusOpen, setRadiusOpen] = useState<string | null>(null);
  /** How round the picked corner is, in % of the way from sharp to full. */
  const roundness = full > 0 ? Math.round(Math.min(1, radius / full) * 100) : 0;

  // Ctrl/⌘ + Z undoes the last change, Ctrl/⌘ + Shift + Z or Ctrl + Y brings it back, Ctrl/⌘ + A picks every page;
  // Delete or Backspace takes the picked corner or pages away and Escape lets them go. While typing, the keys stay with the field.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      if (isTyping() || e.altKey) return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === "a" && !e.shiftKey) {
          e.preventDefault();
          letGo();
          // An object is picked on its own only.
          setPicked(order.filter((id) => !objectOf(net, id)));
          return;
        }
        const back = key === "z" && !e.shiftKey;
        if (!back && !(key === "z" || (key === "y" && !e.shiftKey))) return;
        e.preventDefault();
        const h = history.current;
        const to = (back ? h.past : h.future).at(-1);
        if (!to) return;
        if (back) {
          h.past = h.past.slice(0, -1);
          h.future = [...h.future, net];
        } else {
          h.future = h.future.slice(0, -1);
          h.past = [...h.past, net];
        }
        h.group = null;
        keep(to);
        setPicked((p) => p.filter((id) => to.pages[id] && !objectOf(to, id)));
        setObjectPick((p) => (p && to.objects?.some((o) => o.id === p.id) ? p : null));
        setCorner((c) => (c && to.points[c] ? c : null));
        setEdge(null);
        return;
      }
      if (e.key === "Escape") {
        if (placing) cancelPlacing();
        else if (corner && radiusOpen === corner) setRadiusOpen(null);
        else if (corner) setCorner(null);
        else if (edge) setEdge(null);
        else if (endPick) setEndPick(null);
        else if (objectPick?.end) setObjectPick({ ...objectPick, end: null });
        else letGo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && (object || corner || cells.length || (!!endPick && !!bin))) {
        e.preventDefault();
        remove();
      }
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Open edges, not glued to another once folded and with no closure's flap: where a new page can grow.
  const seams = seamEdges(template);
  const spots: Spot[] = classifyEdges(template)
    .filter((e) => e.kind !== "fold" && !objectOf(net, e.face) && !seams.has(`${e.face}:${e.edge}`) && !tabOf(template, e).kind)
    .map((e) => ({ face: e.face, edge: e.edge, a: e.a, b: e.b }));
  const labels = new Map(order.map((id, i) => [id, String(i + 1)]));
  const corners: Corner[] = order.filter((page) => !objectOf(net, page)).flatMap((page) => net.pages[page].corners.map((point) => ({ point, page, at: net.points[point] })));

  /** A new page on `spot`, picked: the one that closes the hole there, else a square whose corners can be moved into any shape. */
  const addPage = (spot: Spot) => {
    const made = growPage(net, spot.face, spot.edge);
    if (!made) return flash("It would lie over another page on the flat net");
    setNet(made.net);
    setCorner(null);
    setEdge(null);
    setPicked([made.id]);
  };
  /** A page or a whole object added, picked, hanging on the pointer until a click sets it down; the two undo as one. */
  const add = (kind: Addition) => {
    const made = kind === "page" ? addPiece(net) : addObject(net, kind);
    setNet(made.net, `place:${made.id}`);
    letGo();
    if (kind === "page") setPicked([made.id]);
    else setObjectPick({ id: made.id, end: null });
    setPlacing(kind === "page" ? made.id : wallPage(made.id, FRONT));
  };
  const pickedSpot = spots.find((s) => `${s.face}:${s.edge}` === edge) ?? null;
  /** A new corner halfway along the picked edge, picked with its page, to drag or take away again. */
  const splitEdge = (spot: Spot) => {
    const made = insertCorner(net, spot.face, spot.edge);
    setNet(made.net);
    setEdge(null);
    setPicked([spot.face]);
    setCorner(made.point);
    touch(made.point);
  };

  /** `patch` on each of `ids`. */
  const updatePages = (ids: string[], patch: Partial<Page>, group?: string) => {
    if (!ids.length) return;
    change((n) => ({ ...n, pages: { ...n.pages, ...Object.fromEntries(ids.map((id) => [id, { ...n.pages[id], ...patch }])) } }), group);
  };

  const closeConfirm = () => {
    setConfirming(false);
    startOverButton.current?.focus();
  };
  const startOver = () => {
    const next = emptyCustomNet();
    savedAs.current = null;
    setNet({ ...next, name: net.name });
    letGo();
    setPicked([next.root]);
    closeConfirm();
  };

  /** Each page's colour, as in the middle: picked pages blue. */
  const tint = (id: string) => (cells.includes(id) || (object && objectOf(net, id) === object) ? PICKED : undefined);
  const backs = Object.fromEntries(template.faces.flatMap((f) => (tint(f.id) ? [[f.id, tint(f.id)!]] : [])));
  const previewDesign: Design = Object.fromEntries(
    template.faces.map((face, i) => [
      face.id,
      { fill: tint(face.id) ?? "#FFFFFF", pattern: "none", elements: [{ ...textOn(face, String(i + 1), `${face.id}-n`), color: NUMBER }] },
    ]),
  );

  /** The small net beside the shape folds up as the finished template does, its strips hanging out of it. */
  const preview = withParts(template, net);

  /** What the bar above the shape is for: the picked object, else the picked corner, else the picked edge, else the picked pages. */
  const bar = object ? "Box" : corner ? "Corner" : pickedSpot ? "Edge" : cells.length ? (one ? "Page" : "Pages") : endPick && bin ? (bin === "gable" ? "Gable" : "Snap-lock") : null;

  return (
    <div className={`${appPage} max-lg:h-page max-lg:max-h-page max-lg:overflow-hidden`}>
      <SiteHeader tone="fold-blue">
        <Steps current={0} hrefs={["/templates"]} />
      </SiteHeader>

      {/* The shape is what is worked on: it gets the page, with the flat net beside it. What can be done to the picked part floats above it, as on the design page. */}
      <main className={`${appGrid} relative max-lg:flex max-lg:min-h-0 max-lg:flex-col max-sm:px-5 max-sm:pb-5 sm:max-lg:px-10 lg:grid-cols-[minmax(0,1fr)_300px]! xl:grid-cols-[minmax(0,1fr)_340px]!`}>
        {/* The shape being built, folded, standing free on the paper as on the design page; its name above it, written in place. */}
        <section className="flex min-h-0 flex-1 flex-col" aria-label="Net editor">
          {/* A field from the start: a dashed line to write on and a pencil beside it; the whole of it puts the caret in. */}
          <label className="group flex max-w-[calc(100%-56px)] cursor-text lg:max-w-[calc(50*var(--vw)-64px-110px)] items-center gap-2 self-start rounded-[12px] px-2 py-1 transition-colors max-lg:-ml-2 lg:hover:bg-white/70 lg:focus-within:bg-white">
            <input
              aria-label="Name"
              value={net.name}
              placeholder={TEMPLATE_DEFAULT}
              maxLength={NAME_MAX}
              spellCheck={false}
              // Focus shows in the field itself (white ground, dusk line, dusk pencil), not in the app's dashed ring around it.
              style={{ outline: "none" }}
              onChange={(e) => setNet({ ...net, name: e.target.value }, "name")}
              onBlur={() => !net.name.trim() && keep({ ...net, name: TEMPLATE_DEFAULT })}
              className="field-sizing-content min-w-[4ch] max-w-full border-b-[length:var(--line)] border-dashed border-ink-soft/45 bg-transparent pb-1 font-display text-[36px] leading-[50px] outline-none transition-colors group-hover:border-dusk focus:border-dusk max-lg:border-transparent max-lg:pb-0 max-xl:text-[30px] max-xl:leading-[40px] max-sm:text-[26px] max-sm:leading-[34px] max-sm:pb-1.5! max-sm:-mb-1.5"
            />
            <span aria-hidden className="text-ink-soft transition-colors group-hover:text-dusk group-focus-within:text-dusk max-lg:hidden">
              <Icon size={24}>
                <path d="M14.5 4.5l3 3L8 17l-4 1 1-4z M12.5 6.5l3 3" />
              </Icon>
            </span>
          </label>
          {/* On a wide screen the bars float over the whole page, centred in the window, the top one level with the name and the card. */}
          <div className="relative flex min-h-0 flex-1 flex-col lg:static">
          {(bar || end) && (
            <div className="pointer-events-none absolute inset-x-0 top-[138px] z-20 flex justify-start gap-2 sm:top-[226px] lg:top-[calc(var(--edge)-16px)] lg:justify-center lg:px-2">
              {bar && <div role="toolbar" aria-label={bar} onMouseDown={(e) => e.target instanceof HTMLInputElement || e.preventDefault()} className={barShell}>
                {bar === "Box" && object && (
                  <>
                    <button type="button" aria-label="Edit freely" data-tip="Edit freely" onClick={() => (setNet(freeObject(net, object.id)), letGo())} className={toggle(false)}>
                      <BarIcon>
                        <path d="M14.5 4.5l3 3L8 17l-4 1 1-4z M12.5 6.5l3 3" />
                      </BarIcon>
                    </button>
                    <button
                      type="button"
                      aria-label={objectEnd ? `Delete ${objectEnd}` : "Delete box"}
                      data-tip={objectEnd ? `Delete ${objectEnd} · Del` : "Delete box · Del"}
                      disabled={endIsOpen}
                      onClick={remove}
                      className={`${toggle(false)} ${deleteHover} disabled:pointer-events-none disabled:opacity-35`}
                    >
                      <BarIcon>{BIN}</BarIcon>
                    </button>
                  </>
                )}
                {bar === "Corner" && corner && full > 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      aria-label="Round corner"
                      data-tip="Round corner"
                      aria-haspopup="true"
                      aria-expanded={radiusOpen === corner}
                      onClick={() => setRadiusOpen(radiusOpen === corner ? null : corner)}
                      className={`${toggle(false)} ${radiusOpen === corner ? "bg-[#E7EDF3]" : ""}`}
                    >
                      <BarIcon>
                        <path d="M6 17v-5a6 6 0 0 1 6-6h5" />
                      </BarIcon>
                    </button>
                    {/* Stays open while the dot on the curve is dragged, its value going along. */}
                    {radiusOpen === corner && (
                      <AmountPopup
                        name="Corner radius"
                        unit="%"
                        value={roundness}
                        min={0}
                        max={100}
                        step={1}
                        // Any step off 0 is round enough to see, on a small page too.
                        onValue={(pct) => setRadius(corner, pct ? Math.max(SHARP, (full * pct) / 100) : 0, `roundness:${corner}`)}
                      />
                    )}
                  </div>
                )}
                {bar === "Corner" && (
                  <button type="button" aria-label="Delete corner" data-tip="Delete corner · Del" onClick={removePickedCorner} className={`${toggle(false)} ${deleteHover}`}>
                    <BarIcon>{BIN}</BarIcon>
                  </button>
                )}
                {bar === "Edge" && pickedSpot && (
                  <>
                    <button type="button" aria-label="Add page" data-tip="Add page" onClick={() => addPage(pickedSpot)} className={toggle(false)}>
                      <BarIcon>
                        <rect x="5" y="5" width="12" height="12" rx="1" />
                        <path d="M11 8.5v5M8.5 11h5" />
                      </BarIcon>
                    </button>
                    <button type="button" aria-label="Add corner" data-tip="Add corner" onClick={() => splitEdge(pickedSpot)} className={toggle(false)}>
                      <BarIcon>
                        <path d="M3.5 15.5L9 9.5M13 12.5l5.5-6" />
                        <circle cx="11" cy="11" r="2.2" />
                      </BarIcon>
                    </button>
                  </>
                )}
                {(bar === "Page" || bar === "Pages") && (
                  <>
                    {one && foldTree(template).get(one) && (
                      <>
                        <button
                          type="button"
                          aria-label="Lay flat"
                          data-tip="Lay flat"
                          disabled={net.pages[one].fold === 0}
                          onClick={() => updatePages([one], { fold: 0 })}
                          className={`${toggle(false)} disabled:pointer-events-none disabled:opacity-35`}
                        >
                          <BarIcon>
                            <path d="M3.5 14.5h15M7 10.5l4-4 4 4" />
                          </BarIcon>
                        </button>
                        <Divider />
                      </>
                    )}
                    <button type="button" aria-label={one ? "Delete page" : "Delete pages"} data-tip={one ? "Delete page · Del" : "Delete pages · Del"} onClick={removePicked} className={toggle(false)}>
                      <BarIcon>{BIN}</BarIcon>
                    </button>
                  </>
                )}
                {(bar === "Snap-lock" || bar === "Gable") && (
                  <button type="button" aria-label={`Delete ${bin}`} data-tip={`Delete ${bin} · Del`} onClick={removeClosure} className={`${toggle(false)} ${deleteHover}`}>
                    <BarIcon>{BIN}</BarIcon>
                  </button>
                )}
              </div>}
              {/* An end's own bar, in the yellow it is marked in: beside its page's, or alone where it is open. */}
              {endRef && (
                <ClosureBar
                  key={`${endRef.page}:${endRef.edge}`}
                  closure={closure ?? (end?.cover ? "plain" : null)}
                  turns={turnsClosure(net, endRef)}
                  choices={endChoices}
                  onChoose={(kind) => closeEnd(endRef, setClosure(net, endRef, kind as ClosureKind))}
                  onTurn={() => closeEnd(endRef, turnClosure(net, endRef))}
                />
              )}
              {object && objectPick?.end && (
                <ClosureBar
                  key={`${object.id}|${objectPick.end}`}
                  closure={object[objectPick.end].kind}
                  choices={objectPick.end === "top" ? TOPS : BOTTOMS}
                  turns={turnsEnd(object, objectPick.end)}
                  onChoose={(kind) => setNet(objectPick.end === "top" ? setObjectEnd(net, object.id, "top", kind as TopKind) : setObjectEnd(net, object.id, "bottom", kind as BottomKind))}
                  onTurn={() => setNet(turnObjectEnd(net, object.id, objectPick.end!))}
                />
              )}
            </div>
          )}
          <NetStage
            net={template}
            labels={labels}
            picked={cells}
            onPick={(id, add) => (id ? pick(id, add) : letGo())}
            ends={ends}
            opening={pickedEnd && openingAt(net, pickedEnd)}
            onEnd={(key) => {
              const [id, which] = key.split("|");
              if (which) return pickObject(id, which as "top" | "bottom");
              const at = key.lastIndexOf(":");
              letGo();
              setEndPick({ page: key.slice(0, at), edge: Number(key.slice(at + 1)) });
            }}
            onFold={(id, deg, group) => {
              updatePages([id], { fold: deg }, group);
            }}
            onHoldStill={(page, neighbour, group) => change((n) => holdStill(n, page, neighbour), group)}
            onTurnPiece={(root, pose, group) => change((n) => putPiece(n, root, pose), group)}
            spots={spots}
            edge={edge}
            onEdge={(spot) => (letGo(), setEdge(`${spot.face}:${spot.edge}`))}
            onLength={(spot, mm) => {
              const { corners: ring } = netRef.current.pages[spot.face];
              const last = lastCorners.current.find((p) => p === ring[spot.edge] || p === ring[(spot.edge + 1) % ring.length]);
              const next = setEdgeLength(netRef.current, spot.face, spot.edge, mm, last);
              if (typeof next === "string") flash(next);
              else setNet(next);
            }}
            onAdd={(spot) => addPage(spot)}
            preview={(spot) => {
              const made = growPage(net, spot.face, spot.edge);
              return made ? customToTemplate(made.net) : null;
            }}
            corners={corners}
            corner={corner}
            onCorner={(c) => {
              if (c !== corner) setRadiusOpen(null);
              setCorner(c);
              if (c) touch(c);
              setEdge(null);
              setEndPick(null);
            }}
            rounding={corner && full > 0 ? { point: corner, page: pagesAt(net, corner)[0] } : null}
            onRound={setRadius}
            snapTargets={(point) => {
              // The corner's own pages are left out: settling on one of them would fold a page onto itself.
              const mine = pagesAt(net, point);
              const own = new Set(mine.flatMap((id) => net.pages[id].corners));
              const others = order.filter((id) => !mine.includes(id));
              const all = netLengths(net);
              const at = (e: { a: string; b: string }) => e.a === point || e.b === point;
              return {
                ends: all.filter(at).map((e) => net.points[e.a === point ? e.b : e.a]),
                lengths: all.filter((e) => !at(e)).map((e) => e.length),
                corners: Object.entries(net.points)
                  .filter(([id]) => !own.has(id))
                  .map(([id, at]) => ({ at, page: pagesAt(net, id)[0] }))
                  .filter((c) => c.page),
                edges: others.flatMap((page) => {
                  const cs = net.pages[page].corners;
                  return cs.map((k, i) => ({ a: net.points[k], b: net.points[cs[(i + 1) % cs.length]], page }));
                }),
              };
            }}
            lengthsAt={(point) => {
              const same = new Set(sameLength(net, point).map((e) => `${e.a}|${e.b}`));
              return netLengths(net).flatMap((e) => {
                const edge = { page: e.page, a: net.points[e.a], b: net.points[e.b], own: e.a === point || e.b === point, same: same.has(`${e.a}|${e.b}`) };
                return edge.own || edge.same ? [edge] : [];
              });
            }}
            onMoveCorner={(point, to, group) => change((n) => ({ ...n, points: { ...n.points, [point]: to } }), group)}
            onMoveEdge={(a, b, toA, toB, group) => change((n) => ({ ...n, points: { ...n.points, [a]: toA, [b]: toB } }), group)}
            onMovePiece={(page, by, group) => change((n) => movePiece(n, page, by), group)}
            placing={placing}
            onPlaced={() => setPlacing(null)}
            object={object && { id: object.id, page: wallPage(object.id, FRONT), size: object.size, pulls: !objectPick!.end }}
            onSize={(id, side, mm, group) => change((n) => resizeObject(n, id, side, mm), group)}
            onInsertCorner={(page, edge, group) => {
              let point = "";
              change((n) => {
                const made = insertCorner(n, page, edge);
                point = made.point;
                return made.net;
              }, group);
              return point;
            }}
          />
          </div>
          {/* Back to the templates, leaving them as they were: the net worked on here is let go. */}
          <div className="flex justify-start">
            <button
              type="button"
              aria-label="Templates"
              className={backPill}
              onClick={() => {
                try {
                  localStorage.removeItem(CUSTOM_NET_KEY);
                } catch {
                  /* nothing kept to let go of */
                }
                router.push("/templates");
              }}
            >
              <DrawnArrow back />
              <span aria-hidden className="max-sm:hidden">Templates</span>
            </button>
          </div>
        </section>

        <div className="flex flex-col justify-between gap-5 max-lg:contents lg:min-h-0">
          <aside aria-labelledby="editor-flat-title" className={`${panel} px-5 pb-6 pt-4 max-lg:hidden`}>
            <h2 id="editor-flat-title" className={title}>
              Net
            </h2>
            <div
              className="relative"
              onPointerDownCapture={(e) => {
                if ((e.target as Element).closest("svg")) setTurned(true);
              }}
            >
              <FoldViewer
                net={preview}
                design={previewDesign}
                backs={backs}
                idPrefix="editor-3d"
                startFlat
                onSelect={(id) => pick(id, false)}
                className={foldViewer}
              />
              {!turned && <TurnHint className="right-1 top-3 text-dusk" />}
            </div>
          </aside>

          {/* Phone and tablet: a small square card with the net lying flat; a tap opens it large, with the fold slider. */}
          <button
            type="button"
            aria-label="Open the net"
            aria-haspopup="dialog"
            aria-expanded={netOpen}
            onClick={() => setNetOpen(true)}
            className={`${panel} absolute left-5 top-[64px] z-10 flex size-[120px] cursor-pointer flex-col px-3 pb-3 pt-2 text-left sm:left-10 sm:top-[92px] sm:size-[200px] sm:px-5 sm:pb-5 sm:pt-4 lg:hidden ${netOpen ? "invisible" : ""}`}
          >
            <span className={`${title} max-sm:text-[22px]! max-sm:leading-[26px]!`}>Net</span>
            <NetSvg net={template} design={previewDesign} idPrefix="editor-flat" line="1px" className="pointer-events-none mt-1 block min-h-0 w-full flex-1" />
          </button>
          {netOpen && (
            <>
              {/* A tap anywhere outside the open card closes it. */}
              <div aria-hidden className="fixed inset-0 z-30 lg:hidden" onPointerDown={closeNet} />
              <section
                role="dialog"
                aria-labelledby="editor-net-big"
                className={`${panel} absolute left-5 top-[64px] z-40 w-[calc(100%-40px)] origin-top-left px-5 pb-5 pt-3 [--net-from:0.34] sm:left-10 sm:top-[92px] sm:w-[min(520px,calc(100%-80px))] sm:pt-4 sm:[--net-from:0.38] lg:hidden ${
                  netClosing ? "pointer-events-none motion-safe:animate-[net-card-out_200ms_ease-in_both]" : "motion-safe:animate-[net-card-in_300ms_var(--hand-off-ease)_both]"
                }`}
              >
                <div className="flex items-start justify-between">
                  <h2 id="editor-net-big" className={`${title} max-sm:text-[22px]! max-sm:leading-[26px]!`}>
                    Net
                  </h2>
                  <button type="button" aria-label="Close" onClick={closeNet} className="-mr-2 -mt-1 grid size-10 cursor-pointer place-items-center rounded-full transition-colors hover:bg-[#E7EDF3] hover:text-dusk">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={iconStroke(20, 20)} strokeLinecap="round" aria-hidden>
                      <path d="M5 5l10 10M15 5L5 15" />
                    </svg>
                  </button>
                </div>
                <FoldViewer
                  net={preview}
                  design={previewDesign}
                  backs={backs}
                  idPrefix="editor-3d-open"
                  startFlat
                  onSelect={(id) => pick(id, false)}
                  className={`${foldViewer} max-w-none!`}
                />
              </section>
            </>
          )}

          {/* The whole net, as on the design page: start again, quietly, and the way on. */}
          <div className="relative flex items-center justify-end gap-2 max-lg:contents">
            {/* Its first icon level with the name beside it */}
            <div className="flex items-center gap-2 max-lg:absolute max-lg:right-3 max-lg:top-0 max-sm:top-3 sm:max-lg:top-[30px] max-lg:z-10 max-lg:flex-col max-lg:gap-1 sm:max-lg:right-8 max-sm:right-2 max-sm:gap-0 max-sm:[&>button]:size-10 max-sm:[&_svg]:size-6">
            <AddMenu className={round} onAdd={add} />
            <button
              ref={startOverButton}
              type="button"
              aria-label="Start over"
              data-tip="Start over"
              aria-haspopup="dialog"
              onClick={() => setConfirming(true)}
              className={`${round} ${deleteHover}`}
            >
              <EraserIcon />
            </button>
            <button type="button" aria-label={saved ? "Saved" : "Save"} data-tip={saved ? "Saved" : "Save"} onClick={saveNet} className={`${round} ${saved ? "text-dusk" : ""}`}>
              <SaveIcon done={saved} />
            </button>
            </div>
            <button type="button" className={`${nextPill} ml-2 whitespace-nowrap max-lg:absolute max-lg:bottom-5 max-lg:right-5 max-lg:h-12 max-sm:h-10 max-sm:shadow-[0_10px_24px_-8px_rgba(58,56,54,0.32)] sm:max-lg:bottom-[38px] sm:max-lg:right-10`} onClick={finish}>
              Finish template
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

      {confirming && (
        <StartOverDialog onKeep={closeConfirm} onStartOver={startOver} text="Only one page is left." keepLabel="Keep my net" />
      )}
    </div>
  );
}
