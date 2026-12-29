/** `svg` as the text of a file that stands alone: pictures it loads from the site are put into it, others stay as they are. */
export async function svgFile(svg: Element): Promise<string> {
  const copy = svg.cloneNode(true) as Element;
  const pictures = [...copy.querySelectorAll("image")].filter((i) => i.getAttribute("href")?.startsWith("/"));
  const read = new Map<string, Promise<string>>();
  for (const src of pictures.map((i) => i.getAttribute("href")!)) if (!read.has(src)) read.set(src, dataUrl(src));
  await Promise.all(pictures.map(async (i) => i.setAttribute("href", await read.get(i.getAttribute("href")!)!)));
  return new XMLSerializer().serializeToString(copy);
}

/** The picture at `src` as a data: URL; its own address where it can't be loaded. */
async function dataUrl(src: string): Promise<string> {
  const picture = await fetch(src).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
  if (!picture) return new URL(src, location.href).href;
  return new Promise((done) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.readAsDataURL(picture);
  });
}
