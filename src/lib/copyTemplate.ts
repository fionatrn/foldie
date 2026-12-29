// A built-in template turned into a net of the user's own, to change in the editor: the same pages, flaps, windows, lines and
// pieces, blank, under a name of its own.

import { apply, seamEdges, translation, type NetTemplate, type Tab, type Vec2 } from "./net";
import { boxesOf, flapsOf, type Closure } from "./boxes";
import { netPieces, placed } from "./pieces";
import { customToTemplate, NAME_MAX, type CustomNet, type Page, type PageFlap, type Part } from "./templates";

/** How far (mm) clear of the folded shape its loose strips lie on the table in the editor. */
const BESIDE = 20;

const where = (t: { face: string; edge: number }) => `${t.face}:${t.edge}`;
/** A plain glue tab, as an edge gets by itself where it meets another once folded. */
const isPlain = (tab: Tab) => (tab.kind ?? "glue") === "glue" && !Object.entries(tab).some(([k, v]) => v !== undefined && !["face", "edge", "kind"].includes(k));

export function copyTemplate(t: NetTemplate): CustomNet {
  // Corners in one place on the flat net are one corner, shared by the pages that meet there.
  const points: Record<string, Vec2> = {};
  const known = new Map<string, string>();
  const corner = (p: Vec2) => {
    const key = p.map((v) => Math.round(v * 100)).join();
    let id = known.get(key);
    if (!id) {
      id = `p${known.size}`;
      known.set(key, id);
      points[id] = [p[0], p[1]];
    }
    return id;
  };
  const pages: Record<string, Page> = Object.fromEntries(
    t.faces.map((f) => [f.id, { corners: f.points.map(corner), fold: f.fold ?? 90, name: f.name, ...(f.upright && { upright: f.upright }), ...(f.layer && { layer: f.layer }) }]),
  );
  const rounds = Object.fromEntries(t.faces.flatMap((f) => (f.round ?? []).flatMap((r, i) => (r ? [[pages[f.id].corners[i], r]] : []))));
  const aside = t.faces.filter((f) => f.aside).map((f) => f.id);
  const shown = { ...(t.yaw !== undefined && { yaw: t.yaw }), ...(t.pitch !== undefined && { pitch: t.pitch }), ...(t.trueSize && { trueSize: t.trueSize }) };
  const parts = partsOf(t);
  const stands = Object.fromEntries((t.pieces ?? []).flatMap((p) => (p.stands ? [[p.root, p.stands]] : [])));
  const net: CustomNet = {
    name: `My ${t.name}`.slice(0, NAME_MAX).trimEnd(),
    root: t.root,
    points,
    pages,
    ...(Object.keys(rounds).length && { rounds }),
    ...(aside.length && { aside }),
    ...(Object.keys(shown).length && { shown }),
    ...(t.windows?.length && { holes: t.windows }),
    ...(t.lines?.length && { lines: t.lines }),
    ...(Object.keys(stands).length && { stands }),
    ...(Object.keys(parts).length && { parts }),
  };
  return structuredClone(besideShape(withFlapsOf(withProfilesOf(withClosuresOf(net, t), t), t)));
}

/** What a net's pieces are called and where they are glued, as a custom net keeps it. */
function partsOf(t: NetTemplate): Record<string, Part> {
  return Object.fromEntries(
    (t.pieces ?? []).map(({ root, name, on, bent, flatOnly }) => {
      const outline = bent && t.faces.find((f) => f.id === root)!.points;
      return [root, { ...(name && { name }), ...(on && { on }), ...(bent && { bent, outline }), ...(flatOnly && { flatOnly }) }];
    }),
  );
}

/** `net` with the ends that `t`'s flaps close closed by the same closures of its own, so each can be swapped, turned or taken off. */
function withClosuresOf(net: CustomNet, t: NetTemplate): CustomNet {
  const as = (tabs: Tab[]) => tabs.map((tab) => JSON.stringify(Object.entries(tab).filter(([, v]) => v !== undefined).sort())).sort().join();
  const ends = boxesOf(t).flatMap((b) => b.ends);
  const closures = ends.flatMap((end) => {
    const on = new Set(end.edges.map(where));
    // Double walls are their walls' own.
    const there = as(t.tabs.filter((tab) => tab.kind !== "wall" && (tab.face === end.cover || on.has(where(tab)))));
    // The notch goes across from the wall the page hangs on: a tuck flap has one only where the template does.
    const notched = end.edges.some((e) => t.profiles?.some((p) => p.profile === "thumb" && where(p) === where(e)));
    const fits = (["snap", notched ? "tuck-notch" : "tuck"] as const).flatMap((kind) => end.edges.map((e): Closure => ({ kind, page: e.face, edge: e.edge })));
    return fits.find((c) => as(flapsOf(t, c) ?? []) === there && there) ?? [];
  });
  return closures.length ? { ...net, closures } : net;
}

/** `net` with the edges `t` cuts with a profile, but for those its closures bring. */
function withProfilesOf(net: CustomNet, t: NetTemplate): CustomNet {
  const there = new Set((customToTemplate(net).profiles ?? []).map(where));
  const profiles = (t.profiles ?? []).filter((p) => !there.has(where(p))).map(({ face, edge, profile }) => {
    const { corners } = net.pages[face];
    return { page: face, from: corners[edge], to: corners[(edge + 1) % corners.length], profile };
  });
  return profiles.length ? { ...net, profiles } : net;
}

/** `net` with the flaps `t` has. Its glue tabs go on following the folded shape. */
function withFlapsOf(net: CustomNet, t: NetTemplate): CustomNet {
  const flap = ({ face, edge, ...rest }: Tab, kind = rest.kind): PageFlap => {
    const { corners } = net.pages[face];
    return { page: face, from: corners[edge], to: corners[(edge + 1) % corners.length], ...rest, ...(kind && { kind }) } as PageFlap;
  };
  const meeting = seamEdges(customToTemplate(net));
  // A glue tab goes on whichever of the two edges that meet the template has it on, as long as they do.
  const closed = new Set((net.closures ?? []).flatMap((c) => (flapsOf(t, c) ?? []).map(where)));
  const own = t.tabs.filter((tab) => !closed.has(where(tab))).map((tab) => ({ ...flap(tab), ...(isPlain(tab) && meeting.has(where(tab)) && { meets: true }) }));
  const wants = new Set(t.tabs.map(where));
  const extra = customToTemplate({ ...net, flaps: own }).tabs.filter((tab) => !wants.has(where(tab)));
  const flaps = [...own, ...extra.map((tab) => ({ ...flap(tab), kind: "none" as const }))];
  return flaps.length ? { ...net, flaps } : net;
}

/** `net` with `tabs` as its flaps, in place of those it would get by itself; as it is where they are the same. */
export function withOwnFlaps(net: CustomNet, tabs: Tab[]): CustomNet {
  const t = customToTemplate(net);
  const as = (list: Tab[]) => list.map((tab) => JSON.stringify(Object.entries({ ...tab, kind: tab.kind ?? "glue" }).filter(([, v]) => v !== undefined).sort())).sort().join();
  return as(t.tabs) === as(tabs) ? net : withFlapsOf(net, { ...t, tabs });
}

/** `net` with its loose strips lying close beside the folded shape on the table, wherever they are on the flat net. */
function besideShape(net: CustomNet): CustomNet {
  const t = customToTemplate(net);
  const at = placed(t);
  const faces = new Map(t.faces.map((f) => [f.id, f]));
  const xs = (ids: string[]) => ids.flatMap((id) => faces.get(id)!.points.map((p) => apply(at.get(id)!, [p[0], p[1], 0])[0]));
  const isLoose = (root: string) => !!(net.parts?.[root]?.bent || net.parts?.[root]?.flatOnly);
  const pieces = netPieces(t);
  const loose = pieces.filter((p) => isLoose(p.root));
  if (!loose.length) return net;
  const right = Math.max(...xs(pieces.filter((p) => !isLoose(p.root)).flatMap((p) => p.faces)));
  const by = right + BESIDE - Math.min(...xs(loose.flatMap((p) => p.faces)));
  return { ...net, poses: { ...net.poses, ...Object.fromEntries(loose.map((p) => [p.root, translation([by, 0, 0])])) } };
}
