// Pictures copied somewhere else, on another site or in a program, as the clipboard hands them over.

/** An address on its own, with nothing written around it. */
const ADDRESS = /^https?:\/\/\S+$/i;
const PICTURE_ADDRESS = /^https?:\/\/[^\s?#]+\.(jpe?g|png|gif|webp|avif|svg)([?#]\S*)?$/i;

/**
 * The pictures a paste brings: the files themselves ("Copy image", or files copied on the computer), or else the address
 * of one (its link copied, or the part of a site it is on). Null where it brings words, even with a picture of them
 * beside, as spreadsheets do.
 */
export function pastedPictures(data: DataTransfer | null): File[] | string | null {
  if (!data) return null;
  const text = data.getData("text/plain").trim();
  if (text && !ADDRESS.test(text)) return null;
  const files = [...(data.files ?? [])];
  if (files.length) return files;
  if (text) return PICTURE_ADDRESS.test(text) ? text : null;
  // Read without loading or running anything in it.
  const src = new DOMParser().parseFromString(data.getData("text/html"), "text/html").querySelector("img")?.getAttribute("src");
  return src && /^(https?:|data:image\/)/i.test(src) ? src : null;
}

/** The picture at `address`; fails where its site doesn't let other sites read it. */
export async function fetchPicture(address: string): Promise<File> {
  const res = await fetch(address, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${res.status}`);
  const blob = await res.blob();
  return new File([blob], address.startsWith("data:") ? "picture" : (new URL(address).pathname.split("/").pop() ?? "picture"), { type: blob.type });
}
