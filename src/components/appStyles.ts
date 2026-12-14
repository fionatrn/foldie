// The look the app pages share (Figma 05–08): cream ground, white panels,
// Sunshiney card headings and one size of running text.

/** Cream paper ground under the app pages; the page fills the screen on large screens. */
export const appPage = "relative flex min-h-page flex-1 flex-col bg-[#F8F4EF] text-ink lg:h-page lg:max-h-page lg:flex-none lg:overflow-hidden";

/** The three-column grid under the top bar: tools left, the work in the middle, the folded shape right. */
export const appGrid =
  "grid w-full flex-1 gap-5 px-6 pb-6 pt-2 sm:px-10 lg:px-(--side) sm:pb-[38px] sm:pt-[22px] lg:min-h-0 lg:pb-(--edge) lg:pt-[calc(var(--edge)-16px)] lg:grid-cols-[300px_minmax(0,1fr)_340px] lg:grid-rows-[minmax(0,1fr)]";

export const panel = "rounded-[16px] bg-white shadow-[0_18px_40px_-24px_rgba(58,56,54,0.35)]";

/** Card headings: Sunshiney, a step up from the Figma 28 px; on a phone the one heading size, 26 px. */
export const title = "font-display text-[36px] leading-[42px] max-sm:text-[26px] max-sm:leading-[32px]";

/** Running text: one size for blurbs, labels, tile names and the fold slider labels; 18 px on a phone, like the pills. */
export const text = "text-[20px] leading-[26px] max-sm:text-[18px] max-sm:leading-[24px]";

/** A panel whose body scrolls on large screens: the bar stays clear of the rounded corners, thin and light. */
export const scrollPanel = `${panel} lg:flex lg:flex-col lg:overflow-hidden lg:py-3 lg:pr-1`;
export const scrollBody = [
  "lg:min-h-0 lg:flex-1 lg:overflow-y-auto",
  "[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent",
  "[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-ink-soft/20",
  "[@supports_not_selector(::-webkit-scrollbar)]:[scrollbar-width:thin]",
  "[@supports_not_selector(::-webkit-scrollbar)]:[scrollbar-color:rgba(110,107,103,0.2)_transparent]",
].join(" ");

/** The folded preview at the size and type of the templates page. */
export const foldViewer =
  "mx-auto mt-2 max-w-[300px] lg:[&>div:first-child]:mx-auto lg:[&>div:first-child]:max-w-[clamp(120px,calc(100*var(--svh)-480px),300px)] [&_label]:mt-4 [&_label]:text-[20px] [&_label]:leading-[26px] [&_label]:text-ink [&_label_span]:w-auto";

/** The way on to the next step: a fold-blue pill with a drawn arrow ("Design it", "Save & export"). */
export const nextPill =
  "inline-flex items-center gap-2 rounded-full bg-dusk py-2 pl-5 pr-[18px] text-[20px] text-white max-sm:h-10 max-sm:py-0 max-sm:pl-4 max-sm:pr-3.5 max-sm:text-[18px] transition-[background-color,transform] hover:bg-ink active:translate-y-px";

/** A secondary action: an outlined pill drawn with the one line width. */
export const outlinePill =
  "inline-flex items-center justify-center gap-2 rounded-full border-[length:var(--line)] border-ink-soft/45 bg-white px-5 py-1.5 text-[20px] leading-[26px] text-ink max-sm:h-10 max-sm:px-4 max-sm:py-0 max-sm:text-[18px] transition-[border-color,color,transform] hover:border-dusk hover:text-dusk active:translate-y-px disabled:pointer-events-none disabled:opacity-40";

/** The way back, bottom left in the editors: a fold-blue pill with a back arrow; on a phone only the round arrow (48 px). */
export const backPill = `${nextPill} whitespace-nowrap pl-[18px]! pr-5! max-sm:size-10 max-sm:justify-center max-sm:p-0! max-sm:shadow-[0_10px_24px_-8px_rgba(58,56,54,0.32)]`;

/** Added to a button that deletes or clears something: it hovers as the others do in blue, in pink: a pale pink bubble, the icon deeper pink. */
export const deleteHover = "hover:bg-[#FCE4EA]! hover:text-[#C9557A]!";
