// The card deck: a tuck box with a thumb notch in its front, and the 52 cards that go in it, each a piece of its own.
// Folded, it shows as on a table: the box lying on its back, open, a card coming out of it, and others spread around it.

import type { Design, FaceDesign, FaceElement, PhotoPlace } from "./design";
import type { Face, Mount, NetTemplate, Tab, Vec2 } from "./net";

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** A card, in mm: a hair narrower than a poker card, so nine fit on an A4 sheet. */
const CARD = { w: 62, h: 88, round: 3.5 };
/** The box: room for the deck on 0.3 mm paper, and a little play. */
const BOX = { w: 65, h: 91, d: 18 };
/** Room (mm) between the cards on the flat net, and between them and the box. */
const GAP = 4;
const BESIDE = 24;

const SUITS = ["heart", "club", "diamond", "spade"] as const;
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
const NAMES: Partial<Record<(typeof RANKS)[number], string>> = { A: "Ace", J: "Jack", Q: "Queen", K: "King" };

type Card = { id: string; name: string; rank: string; suit: (typeof SUITS)[number]; picture: string };

/** The picture on each card, a row to a suit from ace to king: 26 pictures, each on two cards of different rank and suit. */
const PICTURES: Record<Card["suit"], string> = {
  heart: "pool television hills horse moss market road oranges shore horses ridge pyramids bottles",
  club: "dunes surfer courtyard glow television bottles night-sun desert cherries moss pool red-sun horses",
  diamond: "figs road giraffe sunrise red-sun ridge litter pyramids ink night-sun market shore courtyard",
  spade: "desert cherries ink litter dunes giraffe glow hills sunrise figs surfer oranges horse",
};

const CARDS: Card[] = SUITS.flatMap((suit) => {
  const pictures = PICTURES[suit].split(" ");
  return RANKS.map((rank, i) => ({ id: `${suit}-${rank.toLowerCase()}`, name: `${NAMES[rank] ?? rank} of ${suit}s`, rank, suit, picture: pictures[i] }));
});

/**
 * Where cards show once the box is folded: their middle on its back's page (mm; its top is y = 0), how far they are turned,
 * and how high they lie, those around the box a little below it, so they reach under it. The first two are in the box, on
 * their way out.
 */
const SPREAD: [id: string, x: number, y: number, turn: number, height: number][] = [
  ["spade-5", BOX.w / 2 + 0.8, 6, 0, 14],
  ["club-8", BOX.w / 2, 13, 0, 16.6],
  ["club-3", 84, -30, -8, -6],
  ["diamond-4", -20, -34, 10, -5.5],
  ["heart-a", 128, 6, 7, -5],
  ["club-4", -64, -4, -7, -4.5],
  ["club-2", 88, 50, -5, -4],
  ["heart-9", -26, 48, 6, -3.5],
  ["diamond-9", 124, 88, 9, -3],
  ["heart-j", -66, 84, -9, -2.5],
  ["heart-5", 70, 112, 5, -2],
  ["heart-6", -10, 116, -6, -1.5],
];

function cardDeck(): NetTemplate {
  const { w, h, d } = BOX;
  const walls = 2 * (w + d);
  const left = walls + BESIDE;
  const top = (h - (SUITS.length * (CARD.h + GAP) - GAP)) / 2;
  // Half the box's width each at most, so the two at an end lie side by side; those at the top stand open.
  const dust = { kind: "dust", depth: w / 2 - 8.5 } as const satisfies Partial<Tab>;
  const shown = new Map(SPREAD.map(([id, ...at]) => [id, at]));
  const cards = CARDS.map(({ id, name }, i): Face => ({
    id,
    name,
    points: rect(left + (i % RANKS.length) * (CARD.w + GAP), top + Math.floor(i / RANKS.length) * (CARD.h + GAP), CARD.w, CARD.h),
    round: Array(4).fill(CARD.round),
    aside: true,
  }));
  const faces = new Map(cards.map((c) => [c.id, c]));
  return {
    slug: "card-deck",
    name: "Card deck",
    blurb: "A tuck box and 52 cards for your own pictures.",
    root: "back",
    yaw: 172,
    pitch: 60,
    trueSize: true,
    faces: [
      { id: "back", name: "Back", points: rect(0, 0, w, h) },
      { id: "left", name: "Left", points: rect(w, 0, d, h) },
      { id: "front", name: "Front", points: rect(w + d, 0, w, h) },
      { id: "right", name: "Right", points: rect(2 * w + d, 0, d, h) },
      { id: "lid", name: "Lid", points: rect(0, -d, w, d), upright: 180, fold: 14, aside: true },
      { id: "base", name: "Base", points: rect(0, h, w, d) },
      ...cards,
    ],
    tabs: [
      { face: "lid", edge: 0, kind: "tuck", fold: 10 },
      { face: "base", edge: 2, kind: "tuck" },
      { face: "left", edge: 0, ...dust, fold: -35 },
      { face: "left", edge: 2, ...dust, mirror: true },
      { face: "right", edge: 0, ...dust, mirror: true, fold: -35 },
      { face: "right", edge: 2, ...dust },
      { face: "right", edge: 1 },
    ],
    profiles: [{ face: "front", edge: 0, profile: "thumb" }],
    pieces: [
      { root: "back", name: "Box" },
      ...CARDS.map(({ id, name }) => {
        const lies = shown.get(id);
        if (!lies) return { root: id, name, flatOnly: true };
        const [x, y, turn, height] = lies;
        // The box's back lies printed side down, the cards face up on it: turned over, and round, to stand the way the box does.
        // Held at the middle of the back, however far out it lies: a piece is glued where there is a page.
        const at: Vec2 = [w / 2, h / 2];
        const [dx, dy, r] = [at[0] - x, at[1] - y, ((180 + turn) * Math.PI) / 180];
        const [[cx, cy]] = faces.get(id)!.points;
        const from: Vec2 = [cx + CARD.w / 2 + Math.cos(r) * dx + Math.sin(r) * dy, cy + CARD.h / 2 + Math.sin(r) * dx - Math.cos(r) * dy];
        const on: Mount = { face: "back", at, from, stand: true, turn: 180 + turn, lift: -height };
        return { root: id, name, on };
      }),
    ],
  };
}

export const CARD_DECK = cardDeck();

// ---------------------------------------------------------------------------
// Its example design, Fiona's own: a box in recycled paper, and on every card a picture with its rank and suit in two corners.

const WHITE = "#FFFFFF";
const DARK = "#2B2A28";
const GREY = "#8B8B89";
const BLUE = "#6A83A3";
const FONT = "modern";

/** The ink in the upper and the lower corner, on pictures too light there for white. */
const INKS: Record<string, [upper: string, lower: string]> = {
  ink: [DARK, WHITE],
  pool: [WHITE, DARK],
  horse: [DARK, WHITE],
  horses: [DARK, DARK],
  oranges: [DARK, WHITE],
};

/** Where the corners' marks sit, in from the card's upper left corner, in mm. */
const MARK = { x: 7.6, rank: 7.3, suit: 14, size: 6, across: 5.2 };

function marks({ id, rank, suit, picture }: Card): FaceElement[] {
  const [upper, lower] = INKS[picture] ?? [WHITE, WHITE];
  const x = MARK.x - CARD.w / 2;
  const at = (y: number) => y - CARD.h / 2;
  return [
    { way: 1, rotate: 0, color: upper },
    { way: -1, rotate: 180, color: lower },
  ].flatMap(({ way, rotate, color }): FaceElement[] => [
    { id: `${id}-rank${rotate}`, kind: "text", text: rank, x: x * way, y: at(MARK.rank) * way, size: MARK.size, rotate, color, font: FONT },
    { id: `${id}-suit${rotate}`, kind: "sticker", sticker: `suit-${suit}`, x: x * way, y: at(MARK.suit) * way, w: MARK.across, h: MARK.across, rotate, color },
  ]);
}

export function cardDeckDesign(): Design {
  const plain = (elements: FaceElement[] = []): FaceDesign => ({ fill: GREY, pattern: "none", elements });
  /** A wall in recycled paper: the picture as large, and as far off the middle, as Fiona laid it there. */
  const paper = (photo: Partial<PhotoPlace>, tall: number, elements: FaceElement[] = []): FaceDesign => ({
    ...plain(elements),
    image: "/examples/card-deck/box.jpg",
    photo: { x: 0, y: 0, scale: 1, rotate: 0, wide: 1, tall, ...photo },
  });
  return {
    front: paper({ scale: 1.093 }, 20 / 21, [
      { id: "card-deck-name", kind: "text", text: "your \ncard game", x: 0, y: 33.7, size: 5.2, rotate: 0, color: BLUE, font: "round", bold: true },
    ]),
    back: paper({ scale: 1.115 }, 20 / 21, SUITS.map((suit, i) => ({ id: `card-deck-${suit}`, kind: "sticker", sticker: `suit-${suit}`, x: (i - 1.5) * 7.5, y: 35.5, w: 4.4, h: 4.4, rotate: 0, color: BLUE }))),
    left: paper({ x: 17.85, y: 0.4, scale: 3.886 }, 24 / 91),
    right: paper({ x: 4.41, scale: 4.008 }, 24 / 91),
    lid: plain(),
    base: plain(),
    // Files of the site's own: a design begun from it takes hardly any room in the browser. Designs people keep point to
    // them, so they have to stay where they are.
    ...Object.fromEntries(CARDS.map((card) => [card.id, { fill: WHITE, pattern: "none", image: `/examples/card-deck/${card.picture}.jpg`, elements: marks(card) }])),
  };
}
