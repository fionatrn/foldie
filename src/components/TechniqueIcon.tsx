import { iconStroke } from "@/lib/line";

/**
 * The icons for the folding techniques (issue 133), as drawn in Figma
 * ("Technique icons & 3D · #133", beside "Template tools · idea").
 *
 * Each is drawn on a 96 unit square. Faces are filled with the ground the icon
 * sits on, painted back to front, so a face hides the lines behind it: set
 * `--icon-ground` on the button (white by default; its hover colour on hover).
 */
type Part = { d: string; face?: true };

const TUCK_TOP: Part[] = [
  { d: "M17.45 54.55L10.47 48L42.98 32.51L48 39.27Z", face: true },
  { d: "M48 39.27L43.2 15.49L73.75 30.11L78.55 54.55Z", face: true },
  { d: "M43.2 15.49L37.09 19.85C36 22.04 36.44 23.56 38.4 24.44L59.56 34.91C61.53 36 64.58 37.53 66.98 35.56L73.75 30.11Z", face: true },
  { d: "M17.45 54.55L48 39.27L78.55 54.55L48 69.82Z", face: true },
  { d: "M48 39.27V63.93" },
  { d: "M17.45 54.55L48 69.82V89.45L17.45 74.18Z", face: true },
  { d: "M48 69.82L78.55 54.55V74.18L48 89.45Z", face: true },
  { d: "M78.55 54.55L87.93 55.42L59.56 69.82H48Z", face: true },
];

/** The tall box of the add menu, its tuck flap on top. */
const TUCK_BOX: Part[] = [
  { d: "M16.15 43.64L9.16 37.09L41.67 21.6L46.69 28.36Z", face: true },
  { d: "M46.69 28.36L41.89 4.58L72.44 19.2L77.24 43.64Z", face: true },
  { d: "M41.89 4.58L35.78 8.95C34.69 11.13 35.13 12.65 37.09 13.53L58.25 24C60.22 25.09 63.27 26.62 65.67 24.65L72.44 19.2Z", face: true },
  { d: "M16.15 43.64L46.69 28.36L77.24 43.64L46.69 58.91Z", face: true },
  { d: "M46.69 28.36V53.02" },
  { d: "M16.15 43.64L46.69 58.91V91.64L16.15 76.36Z", face: true },
  { d: "M46.69 58.91L77.24 43.64V76.36L46.69 91.64Z", face: true },
  { d: "M77.24 43.64L86.62 44.51L58.25 58.91H46.69Z", face: true },
];

const MAILER: Part[] = [
  { d: "M17.02 58.04L47.56 42.76L78.11 58.04L47.56 73.31Z", face: true },
  { d: "M47.56 42.76V55.85M47.56 55.85L30.11 64.58M47.56 55.85L65.02 64.58" },
  { d: "M47.56 42.76L42.55 15.93L72.44 29.67L78.11 58.04Z", face: true },
  { d: "M43.64 21.38L42.55 15.93L72.44 29.67L64.58 32.07Z", face: true },
  { d: "M47.56 42.76L39.71 41.67C37.96 41.67 37.53 39.93 37.09 39.05L34.47 26.4C34.47 24.65 33.6 23.56 35.56 21.6L39.05 18.98L43.64 21.38Z", face: true },
  { d: "M39.05 18.98L32.95 15.93H42.55L43.64 21.38Z", face: true },
  { d: "M39.05 18.98L42.11 17.02" },
  { d: "M71.78 30.98L65.24 35.56C63.27 37.53 64.15 38.84 64.15 40.58L66.76 53.02C67.2 54.11 67.85 55.64 69.38 55.64L77.24 56.73Z", face: true },
  { d: "M17.02 58.04L47.56 73.31V86.4L17.02 71.13Z", face: true },
  { d: "M47.56 73.31L78.11 58.04V71.13L47.56 86.4Z", face: true },
];

/** A box seen from above, its bottom edge open for the bottom closures. */
const UPRIGHT: Part[] = [
  { d: "M17.45 28.36L48 13.09L78.55 28.36L48 43.64Z", face: true },
  { d: "M17.45 28.36L48 43.64V63.27L17.45 48Z", face: true },
  { d: "M48 43.64L78.55 28.36V48L48 63.27Z", face: true },
];

const ICONS = {
  // Closures: what an end of a box can close with
  tuckFlap: TUCK_TOP,
  gable: [
    { d: "M34.91 28.58V15.93L63.27 28.58V41.02Z", face: true },
    { d: "M41.89 25.31L53.89 30.55" },
    { d: "M48 69.82L78.55 54.55L63.27 41.02Z", face: true },
    { d: "M17.45 54.55L48 69.82L63.27 41.02L34.91 28.58Z", face: true },
    { d: "M17.45 54.55L48 69.82V89.45L17.45 74.18Z", face: true },
    { d: "M48 69.82L78.55 54.55V74.18L48 89.45Z", face: true },
  ],
  mailerLid: MAILER,
  snapLockBottom: [
    ...UPRIGHT,
    { d: "M17.45 48V67.64L30.55 74.18V80.73L48 89.45V63.27Z", face: true },
    { d: "M48 63.27L58.04 74.18V82.04L73.09 74.18V67.64L78.55 48Z", face: true },
  ],
  tuckBottom: [
    ...UPRIGHT,
    { d: "M48 63.27L46.04 85.96L75.49 71.56L78.55 48Z", face: true },
    { d: "M46.04 85.96L41.89 92.51C39.93 95.56 43.85 94.47 46.04 93.6L67.42 83.56C69.38 82.25 70.47 82.04 72 79.42L75.49 71.56Z", face: true },
    { d: "M17.45 48L20.07 58.04L41.89 68.51L48 63.27Z", face: true },
  ],
  // A page another page folds over
  halfMoonLock: [{ d: "M32.73 43.64H63.27M37.09 43.64C44.36 56.73 51.64 56.73 58.91 43.64M17.45 17.45H78.55V78.55H17.45Z" }],
  // A free corner
  roundCorner: [{ d: "M17.45 78.55V43.64C17.45 26.18 26.18 17.45 43.64 17.45H78.55" }],
  // The closure bar: move a closure on to the next edge
  turn: [
    { d: "M31 16.57C33.21 15.09 36.13 13.89 39.5 13.1C42.86 12.3 46.58 11.93 50.3 12.01C54.03 12.1 57.66 12.63 60.86 13.58C64.07 14.52 66.76 15.84 68.69 17.43C70.61 19.01 71.72 20.8 71.92 22.64C72.11 24.49 71.38 26.33 69.8 28M69.8 28L74 27.13M69.8 28L68.69 24.5" },
    { d: "M13.09 54.55L43.64 39.27V19.64L13.09 34.91Z", face: true },
    { d: "M13.09 54.55L43.64 39.27L74.18 54.55L43.64 69.82Z", face: true },
    { d: "M43.64 39.27V58.91" },
    { d: "M13.09 54.55L43.64 69.82V87.27L13.09 72Z", face: true },
    { d: "M43.64 69.82L74.18 54.55V72L43.64 87.27Z", face: true },
  ],
  // The add menu
  blankPage: [{ d: "M21.82 15.27H74.18V80.73H21.82Z" }],
  tuckFlapBox: TUCK_BOX,
  tuckFlapNotchBox: [...TUCK_BOX, { d: "M27.49 49.31C27.49 58.47 35.35 62.4 35.35 53.24" }],
  snapLockBox: [
    { d: "M22.04 33.78L16.36 28.44L42.84 15.82L46.93 21.33Z", face: true },
    { d: "M46.93 21.33L43.02 1.96L67.91 13.87L71.82 33.78Z", face: true },
    { d: "M43.02 1.96L38.04 5.51C37.16 7.29 37.51 8.53 39.11 9.24L56.36 17.78C57.96 18.67 60.44 19.91 62.4 18.31L67.91 13.87Z", face: true },
    { d: "M22.04 33.78L46.93 21.33L71.82 33.78L46.93 46.22Z", face: true },
    { d: "M46.93 21.33V41.42" },
    { d: "M22.04 33.78L46.93 46.22V72.89L22.04 60.44Z", face: true },
    { d: "M46.93 46.22L71.82 33.78V60.44L46.93 72.89Z", face: true },
    { d: "M71.82 33.78L79.47 34.49L56.36 46.22H46.93Z", face: true },
    { d: "M22.04 60.44V76.44L32.71 81.78V87.11L46.93 94.22V72.89Z", face: true },
    { d: "M46.93 72.89L55.11 81.78V88.18L67.38 81.78V76.44L71.82 60.44Z", face: true },
  ],
  gableBox: [
    { d: "M34.91 17.24V4.58L63.27 17.24V29.67Z", face: true },
    { d: "M41.89 13.96L53.89 19.2" },
    { d: "M48 58.47L78.55 43.2L63.27 29.67Z", face: true },
    { d: "M17.45 43.2L48 58.47L63.27 29.67L34.91 17.24Z", face: true },
    { d: "M17.45 43.2L48 58.47V91.2L17.45 75.93Z", face: true },
    { d: "M48 58.47L78.55 43.2V75.93L48 91.2Z", face: true },
  ],
  mailerBox: MAILER,
  // A tray, its lid standing open: a front and a side on it, the slit it locks by in the front
  bakeryBox: [
    { d: "M17.02 58.04L47.56 42.76L78.11 58.04L47.56 73.31Z", face: true },
    { d: "M47.56 42.76V57.6M47.56 57.6L32.29 65.24M47.56 57.6L62.84 65.24" },
    { d: "M47.56 42.76L44.29 17.45L36.44 21.38L39.05 43.64Z", face: true },
    { d: "M47.56 42.76L44.29 17.45L74.84 32.73L78.11 58.04Z", face: true },
    { d: "M44.29 17.45L36.44 25.31L67 40.58L74.84 32.73Z", face: true },
    { d: "M46.69 28.36L56.73 33.38" },
    { d: "M17.02 58.04L47.56 73.31V88.15L17.02 72.87Z", face: true },
    { d: "M47.56 73.31L78.11 58.04V72.87L47.56 88.15Z", face: true },
  ],
} satisfies Record<string, Part[]>;

export type TechniqueIconName = keyof typeof ICONS;
export const TECHNIQUE_ICONS = Object.keys(ICONS) as TechniqueIconName[];

/** One technique's icon, its line as fine as every other icon's whatever its size (56 px: a pattern tile). */
export function TechniqueIcon({ name, size = 56 }: { name: TechniqueIconName; size?: number }) {
  const parts: Part[] = ICONS[name];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      stroke="currentColor"
      strokeWidth={iconStroke(size, 96)}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {parts.map((p, i) => (
        <path key={i} d={p.d} fill={p.face ? "var(--icon-ground, #fff)" : undefined} />
      ))}
    </svg>
  );
}
