/** Where a name wider than a tile may break: the hyphen only shows when the line does break there. */
const BREAKS: Record<string, string> = {
  Instructions: "Instruc\u00ADtions",
  Chocolate: "Choco\u00ADlate",
};

/**
 * The name under a tile to pick from (pattern, shape, sticker). It keeps to the tile's width, on lines set close.
 * The button around it carries the plain name as its label, so a break is never read out.
 */
export function TileName({ name }: { name: string }) {
  return <span className="mt-1.5 block text-[17px] leading-[17px] [overflow-wrap:anywhere] max-sm:text-[14px] max-sm:leading-[15px]">{BREAKS[name] ?? name}</span>;
}
