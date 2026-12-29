// The photos in designs, kept in the browser's large store (IndexedDB): local storage holds a few megabytes for the whole
// site, some twenty photos. A design kept there names its photos instead of holding them. All are read into memory once,
// when the site opens, so designs can be read and drawn straight away.

import { newId } from "./templates";

const DB = "foldie";
const STORE = "photos";
const PHOTOS_EVENT = "foldie:photos";
/** What stands in for a photo in a kept design: this and the photo's id. */
const NAME = /^foldie-photo:([\w-]+)$/;

/** Where designs' pages are kept in local storage, each under this and its id. */
export const DESIGN_PAGES = "foldie:my-design:";
/** Where the photos to pick for each design are kept, likewise: also the ones on none of its pages. */
export const DESIGN_ROW = "foldie:design-photos:";
/** How long (ms) a photo no design names is still kept: a week. */
const UNUSED = 7 * 24 * 60 * 60 * 1000;

type Kept = { id: string; data: string; added: number };

let db: IDBDatabase | null = null;
let opening: Promise<void> | null = null;
/** Whether the photos can be read by now; from the start where the browser has no large store. */
let open = typeof indexedDB === "undefined";
/** Every photo known here, by its id, and the id by the photo. */
const byId = new Map<string, string>();
const idOf = new Map<string, string>();
/** Photos on their way into the store. */
const writing = new Set<Promise<void>>();
/** Photos the store turned away, for want of room. */
const failed = new Set<string>();
/** The photos of the design kept last. */
let last = new Set<string>();
/** Photos designs name that the store turned out not to have: not waited for again. */
const absent = new Set<string>();
/** Goes up whenever photos are read from the store, so what was drawn without them can be drawn anew. */
let readings = 0;

const know = (id: string, data: string) => {
  byId.set(id, data);
  idOf.set(data, id);
};

const asked = <T>(r: IDBRequest<T>) =>
  new Promise<T>((yes, no) => {
    r.onsuccess = () => yes(r.result);
    r.onerror = () => no(r.error);
  });

/** Opens the store and reads the photos; does it once, however often it is asked for. Never fails: without the store, photos stay in their designs. */
export function openPhotos(): Promise<void> {
  if (open && !db) return Promise.resolve();
  return (opening ??= read());
}

async function read() {
  const reading = readStore().catch(() => {
    /* No large store here (a private window, say). */
  });
  // Given up on where the browser never answers, later when designs name photos: a slow computer may take a while to read them.
  const patience = namedPhotos().size ? 60_000 : 5000;
  await Promise.race([reading, new Promise((yes) => setTimeout(yes, patience))]);
  open = true;
  told();
  // An answer after all: what is drawn from here on has its photos.
  if (!db) void reading.then(() => db && told());
}

async function readStore() {
  const request = indexedDB.open(DB, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
  const found = await asked(request);
  const kept = await asked<Kept[]>(found.transaction(STORE).objectStore(STORE).getAll());
  for (const p of kept) know(p.id, p.data);
  db = found;
  await moveIn();
  dropUnused(kept);
}

function told() {
  readings++;
  window.dispatchEvent(new Event(PHOTOS_EVENT));
}
export const photoReadings = () => readings;

/** The ids of every photo the kept designs name. */
const namedPhotos = () => new Set([...designKeys(), ...Object.keys(localStorage).filter((k) => k.startsWith(DESIGN_ROW))].flatMap((key) => [...localStorage.getItem(key)!.matchAll(/"foldie-photo:([\w-]+)"/g)].map((m) => m[1])));

const designKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(DESIGN_PAGES));

/** Moves photos out of designs that still hold them. A design lets go of its photos only once the store has them all. */
async function moveIn() {
  for (const key of designKeys()) {
    const raw = localStorage.getItem(key)!;
    if (!raw.includes('"data:image/')) continue;
    try {
      const packed = packPhotos(JSON.parse(raw));
      await photosKept();
      if (!photosFit()) return;
      if (localStorage.getItem(key) === raw) localStorage.setItem(key, packed);
    } catch {
      /* A broken design stays as it is. */
    }
  }
}

/** Takes photos no design names out of the store; ones put in lately stay, as an open tab may bring them back with undo. */
function dropUnused(kept: Kept[]) {
  const named = namedPhotos();
  const gone = kept.filter((p) => !named.has(p.id) && p.added < Date.now() - UNUSED);
  if (!gone.length) return;
  const store = db!.transaction(STORE, "readwrite").objectStore(STORE);
  for (const p of gone) {
    store.delete(p.id);
    byId.delete(p.id);
    idOf.delete(p.data);
  }
}

/** Reads photos another tab has put in since. */
export async function findNewPhotos(): Promise<void> {
  if (!db) return;
  try {
    const store = db.transaction(STORE).objectStore(STORE);
    const ids = (await asked(store.getAllKeys())) as string[];
    const found = await Promise.all(ids.filter((id) => !byId.has(id)).map((id) => asked<Kept>(store.get(id))));
    for (const p of found) know(p.id, p.data);
    if (found.length) told();
  } catch {
    /* They show on the next visit. */
  }
}

/** Photos the kept designs name that aren't known here: another tab put them in. */
const unread = () => (db ? [...namedPhotos()].filter((id) => !byId.has(id) && !absent.has(id)) : []);

/** Whether every photo the kept designs name can be read, as a store React can watch: watching fetches those another tab has put in. */
export const photosHere = () => open && !unread().length;
export function subscribePhotosHere(on: () => void) {
  const unwatch = subscribePhotos(on);
  void openPhotos().then(async () => {
    // A design may name a photo a moment before the other tab has it in the store.
    for (let tries = 0; tries < 4 && unread().length; tries++) {
      if (tries) await new Promise((yes) => setTimeout(yes, 250));
      await findNewPhotos();
    }
    const gone = unread();
    if (!gone.length) return;
    for (const id of gone) absent.add(id);
    on();
  });
  return unwatch;
}

/** Whether the photos can be read by now, as a store React can watch: watching opens it. */
export const photosOpen = () => open;
export function subscribePhotos(on: () => void) {
  window.addEventListener(PHOTOS_EVENT, on);
  void openPhotos();
  return () => window.removeEventListener(PHOTOS_EVENT, on);
}

/** Puts photo `id` in the store. */
function write(id: string) {
  const done = new Promise<void>((yes, no) => {
    const t = db!.transaction(STORE, "readwrite");
    t.oncomplete = () => yes();
    t.onabort = () => no(t.error);
    t.objectStore(STORE).put({ id, data: byId.get(id)!, added: Date.now() } satisfies Kept);
  })
    .then(
      () => void failed.delete(id),
      () => void failed.add(id),
    )
    .finally(() => writing.delete(done));
  writing.add(done);
}

/** Whether `photo` is only the name of one that couldn't be read: nothing to show. */
export const isUnread = (photo: string) => NAME.test(photo);

/** Whether photos are still on their way into the store. */
export const photosWaiting = () => writing.size > 0;

/** Once every photo put in so far is in the store for good, or turned away (see `photosFit`). */
export async function photosKept(): Promise<void> {
  await Promise.all(writing);
}

/** Whether the store took every photo of the design kept last; one it turned away is tried again as the design is next kept. */
export const photosFit = () => ![...last].some((id) => failed.has(id));

/** The text to keep `value` as, its photos put in the store and named instead. */
export function packPhotos(value: unknown): string {
  const named = new Set<string>();
  last = named;
  return JSON.stringify(value, (_, v) => {
    if (!db || typeof v !== "string" || !v.startsWith("data:image/")) return v;
    let id = idOf.get(v);
    if (!id) {
      id = newId("p");
      know(id, v);
      write(id);
    } else if (failed.has(id) && !named.has(id)) write(id);
    named.add(id);
    return `foldie-photo:${id}`;
  });
}

/** What `packPhotos` made the text of, photos and all. One that isn't here keeps its name, so keeping the design again loses nothing. */
export function unpackPhotos(text: string): unknown {
  return JSON.parse(text, (_, v) => (typeof v === "string" ? (byId.get(NAME.exec(v)?.[1] ?? "") ?? v) : v));
}
