// An end of a box standing open, as it is shown while picked: what closes it swung out from the wall it hangs from. Only how
// it is shown: the net and its folds stay as they are.

import { gablePages } from "./boxes";
import { cartonPage } from "./cartons";
import { closureOn, endAt, type EndRef } from "./closures";
import { flapId, liftLayers, withStandingWalls } from "./flaps";
import { foldTransforms, foldTree, mul, type Mat, type NetTemplate } from "./net";
import { objectOf } from "./objects";
import { netPieces } from "./pieces";
import { customToTemplate, type CustomNet } from "./templates";

/** How far each page and flap of what closes an end is folded (degrees) while it stands open, and a wall that keeps still. */
export type Opening = { wall: string; folds: Record<string, number> };

/** A lid leans back a little past upright; the tongue on it and the dust flaps beside it are half folded in. */
const LID = -20;
const TONGUE = 30;
const DUST = 45;
/** A snap-lock's flaps hang loose, spread a little. */
const SNAP = -15;

/** How the end that edge is on stands open; null where nothing on it opens: a glued page, a base, or nothing at all. */
export function openingAt(net: CustomNet, at: EndRef): Opening | null {
  const end = endAt(net, at);
  if (!end) return null;
  const c = closureOn(net, at);
  const o = objectOf(net, at.page);
  const t = customToTemplate(net);
  const tree = foldTree(t);
  const flapsOn = (face: string, fold: number) => t.tabs.filter((tab) => tab.face === face).map((tab) => [flapId(face, tab.edge), fold] as const);
  /** The flaps on the walls round the end; a double wall is a part of its wall and stays as it is. */
  const along = (fold: number) => end.edges.filter((e) => !t.tabs.some((tab) => tab.kind === "wall" && tab.face === e.face && tab.edge === e.edge)).map((e) => [flapId(e.face, e.edge), fold] as const);

  if (c?.kind === "snap") return { wall: c.page, folds: Object.fromEntries(along(SNAP)) };
  if (c?.kind === "gable") {
    const { roofs, handles, sides } = gablePages(t, c.page, c.edge)!;
    return { wall: c.page, folds: Object.fromEntries([...roofs, ...handles, ...sides].map((id) => [id, 0])) };
  }
  if (o?.top.kind === "gable" && !end.cover && end.edges.some((e) => tree.get(cartonPage(o.id, "roof-a"))?.parent === e.face)) {
    // Straight up, each part in one plane with the wall below it.
    const parts = Object.keys(net.pages).filter((id) => objectOf(net, id) === o && /-(roof|handle|gable)-/.test(id));
    return { wall: end.edges[0].face, folds: Object.fromEntries(parts.map((id) => [id, 0])) };
  }
  const lid = end.cover;
  if (!lid || !(c || (o && ["mailer", "bakery"].includes(o.top.kind) && lid === cartonPage(o.id, "top")))) return null;
  // The wall it hangs from; the fold between the two is kept with whichever of them hangs on the other.
  const hangs = end.edges.find((e) => tree.get(lid)?.parent === e.face);
  const wall = hangs?.face ?? end.edges.find((e) => tree.get(e.face)?.parent === lid)!.face;
  return { wall, folds: Object.fromEntries([[hangs ? lid : wall, LID], ...flapsOn(lid, TONGUE), ...(c && c.kind !== "mailer" ? along(DUST) : [])]) };
}

/** The rigid move `m`, undone. */
const undone = (m: Mat): Mat => {
  const back = (i: number) => -(m[i] * m[3] + m[4 + i] * m[7] + m[8 + i] * m[11]);
  return [m[0], m[4], m[8], back(0), m[1], m[5], m[9], back(1), m[2], m[6], m[10], back(2)];
};

/**
 * Where every page and flap of `net` is with `opening`'s end standing open, `transforms` being where they are with it closed.
 * What the end closes keeps still, and so does every other piece.
 */
export function standOpen(net: NetTemplate, transforms: Map<string, Mat>, { wall, folds }: Opening): Map<string, Mat> {
  const flapped = withStandingWalls(net);
  const open = { ...flapped, faces: flapped.faces.map((f) => (f.id in folds ? { ...f, fold: folds[f.id] } : f)) };
  const piece = netPieces(open).find((p) => p.faces.includes(wall));
  if (!piece) return transforms;
  const swung = liftLayers(open, foldTransforms(open, 1), 1);
  const stay = mul(transforms.get(wall)!, undone(swung.get(wall)!));
  return new Map([...transforms, ...piece.faces.map((id) => [id, mul(stay, swung.get(id)!)] as const)]);
}
