// Flaps on outer edges: glue tabs, tuck flaps and dust flaps.
// A glue tab is glued down and stays flat on the net; tuck and dust flaps fold into the box like pages.

import { classifyEdges, flapPolygon, type NetTemplate } from "./net";

export { flapDepth, flapPolygon, SHOULDER } from "./net";

/** How far (degrees) a tuck or dust flap folds: just past square, so it lies inside the box rather than in its wall. */
export const FLAP_FOLD = 92;

/** The id a flap goes by as a page of its own: its page and edge. */
export const flapId = (face: string, edge: number) => `${face}~${edge}`;

/** Whether `id` names a flap added by `withFlaps`, not a page of the net. */
export const isFlap = (id: string) => id.includes("~");

/**
 * The net with each tuck and dust flap as a page of its own, hanging off its edge, so it folds into the box with the
 * rest. Glue tabs stay tabs.
 */
export function withFlaps(net: NetTemplate): NetTemplate {
  const folding = net.tabs.filter((t) => t.kind === "tuck" || t.kind === "dust");
  if (!folding.length) return net;
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const edges = classifyEdges(net);
  const added = folding.flatMap((t) => {
    const face = faces.get(t.face);
    const e = edges.find((x) => x.kind === "tab" && x.face === t.face && x.edge === t.edge);
    if (!face || !e) return [];
    return [{ id: flapId(t.face, t.edge), name: `${face.name} flap`, points: flapPolygon(face, t, e.a, e.b), upright: face.upright, fold: FLAP_FOLD }];
  });
  return { ...net, faces: [...net.faces, ...added], tabs: net.tabs.filter((t) => !folding.includes(t)) };
}
