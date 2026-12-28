/** The name under a tile to pick from (pattern, shape, sticker): it keeps to the tile's width, on lines set close. */
export function PickName({ children }: { children: string }) {
  return <span className="mt-1.5 block text-[17px] leading-[17px] [overflow-wrap:anywhere] max-sm:text-[14px] max-sm:leading-[15px]">{children}</span>;
}
