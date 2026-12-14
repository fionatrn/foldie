// A design as a file of its own: taken out of this browser to keep, move or hand over, and opened back in.

import { normalizeDesign } from "./design";
import { designKey, getDesignInfo, loadPrint, newDesignId, storeDesign, storePrint, type PrintSettings } from "./designs";
import { getSaved, loadSaved, newSavedId, readSavedTemplate, SAVED_EVENT, SAVED_KEY, savedId, savedSlug, storeSaved, type SavedTemplate } from "./finish";
import { loadNet } from "./useDesign";

/** What a design file holds. `template` is the slug it is drawn on; `own`, that template where it is the user's own. */
type DesignFileData = { foldie: "design"; version: 1; name: string; template: string; pages: unknown; print?: PrintSettings; own?: SavedTemplate };

/** Why a file could not be opened: not a design file, or one on a template this site doesn't know, or no room left. */
export type OpenFailure = "broken" | "template" | "full";

/** The design file for design `id`: its name and its text (JSON); null where there is no such design. */
export function designFile(id: string): { name: string; text: string } | null {
  const info = getDesignInfo(id);
  const raw = info && localStorage.getItem(designKey(id));
  if (!info || !raw) return null;
  const own = savedId(info.template);
  const data: DesignFileData = {
    foldie: "design",
    version: 1,
    name: info.name,
    template: info.template,
    pages: JSON.parse(raw),
    ...(loadPrint(id) && { print: loadPrint(id)! }),
    ...(own && getSaved(own) && { own: getSaved(own)! }),
  };
  return { name: `${fileName(info.name)}.foldie.json`, text: JSON.stringify(data) };
}

/** A name a file can have on any system. */
const fileName = (name: string) => name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").trim() || "Design";

/**
 * Opens a design file's text as a new design in the list (never over one that is there): on the user's own template it
 * carries, kept anew unless the very same one is here already. Nothing changes where it can't be opened.
 */
export function openDesignFile(text: string): { ok: true; id: string } | { ok: false; why: OpenFailure } {
  let data: Partial<DesignFileData>;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, why: "broken" };
  }
  if (!data || data.foldie !== "design" || typeof data.template !== "string" || !data.pages || typeof data.pages !== "object") return { ok: false, why: "broken" };

  let template = data.template;
  const before = localStorage.getItem(SAVED_KEY);
  /** Puts the saved templates back as they were, where a template was kept for a design that then could not be. */
  const undo = () => {
    if (localStorage.getItem(SAVED_KEY) === before) return;
    if (before === null) localStorage.removeItem(SAVED_KEY);
    else localStorage.setItem(SAVED_KEY, before);
    window.dispatchEvent(new Event(SAVED_EVENT));
  };
  if (savedId(template)) {
    const own = readSavedTemplate(data.own);
    if (!own) return { ok: false, why: "template" };
    const same = loadSaved().find((s) => sameTemplate(s, own));
    if (same) template = savedSlug(same.id);
    else {
      const id = getSaved(own.id) ? newSavedId() : own.id;
      if (!storeSaved({ ...own, id, net: { ...own.net, id } })) return { ok: false, why: "full" };
      template = savedSlug(id);
    }
  }
  const net = loadNet(template);
  if (!net) return { ok: false, why: "template" };

  const id = newDesignId();
  const name = typeof data.name === "string" ? data.name : undefined;
  if (!storeDesign(id, template, normalizeDesign(data.pages, net.faces), name)) {
    localStorage.removeItem(designKey(id));
    undo();
    return { ok: false, why: "full" };
  }
  const print = data.print;
  if (print && typeof print.paper === "string" && typeof print.scale === "number" && print.scale > 0) storePrint(id, print);
  return { ok: true, id };
}

/** Two templates of the user's the same but for when they were kept. */
const sameTemplate = (a: SavedTemplate, b: SavedTemplate) => JSON.stringify({ ...a, saved: 0 }) === JSON.stringify({ ...b, saved: 0 });

