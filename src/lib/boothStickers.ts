// Stickers for the photo booth and the ticket dispenser: in the hand of the other stickers, fine ink lines on the 32 grid.
// A few have solid parts (`solid`, by path), filled in the ink: the photos on a sample strip, the shine on a mirror.

export const BOOTH_STICKERS = [
  {
    id: "photo-strip",
    name: "Photo strip",
    paths: [
      "M5.5 2L26.5 2C27.3 2 28 2.7 28 3.5L28 28.5C28 29.3 27.3 30 26.5 30L5.5 30C4.7 30 4 29.3 4 28.5L4 3.5C4 2.7 4.7 2 5.5 2Z",
      "M8 5L24 5L24 12L8 12ZM8 14.5L24 14.5L24 21.5L8 21.5ZM8 24L24 24L24 27L8 27Z",
    ],
  },
  {
    id: "mirror",
    name: "Mirror",
    paths: [
      "M16 3C22.6 3 27 8.8 27 16C27 23.2 22.6 29 16 29C9.4 29 5 23.2 5 16C5 8.8 9.4 3 16 3Z",
      "M8.6 18.8L18.4 6.6M10.8 24.4L23.4 9.4M17.6 26.4L25.4 17.2",
    ],
  },
  {
    id: "drape",
    name: "Curtain",
    paths: ["M8 1.5C6.2 9.5 9.6 19.5 6.8 30.5M16 1.5C17.8 10.5 14.4 20.5 16.6 30.5M24 1.5C22.2 9.5 25.8 18.5 23.4 30.5"],
  },
  {
    id: "camera",
    name: "Camera",
    paths: [
      "M6 10.5L10.5 10.5L12.5 7.5L19.5 7.5L21.5 10.5L26 10.5C27.1 10.5 28 11.4 28 12.5L28 23C28 24.1 27.1 25 26 25L6 25C4.9 25 4 24.1 4 23L4 12.5C4 11.4 4.9 10.5 6 10.5Z",
      "M21 17.5C21 20.3 18.8 22.5 16 22.5C13.2 22.5 11 20.3 11 17.5C11 14.7 13.2 12.5 16 12.5C18.8 12.5 21 14.7 21 17.5Z",
      "M24.4 13.8L24.5 13.9M7 8.5L9.5 8.5",
    ],
  },
  {
    id: "notes",
    name: "Instructions",
    paths: [
      "M7 3.5L25 3.5C25.8 3.5 26.5 4.2 26.5 5L26.5 27C26.5 27.8 25.8 28.5 25 28.5L7 28.5C6.2 28.5 5.5 27.8 5.5 27L5.5 5C5.5 4.2 6.2 3.5 7 3.5Z",
      "M9 8L20.5 8",
      "M9 12L12.5 12L12.5 15.5L9 15.5ZM9 17.5L12.5 17.5L12.5 21L9 21ZM9 23L12.5 23L12.5 26.5L9 26.5Z",
      "M15 13.8L23.5 13.8M15 19.3L23.5 19.3M15 24.8L21 24.8",
    ],
  },
  {
    id: "coin-slot",
    name: "Coin slot",
    paths: [
      "M10 3.5L22 3.5C23.1 3.5 24 4.4 24 5.5L24 26.5C24 27.6 23.1 28.5 22 28.5L10 28.5C8.9 28.5 8 27.6 8 26.5L8 5.5C8 4.4 8.9 3.5 10 3.5Z",
      "M16 7.5L16 14.5",
      "M12 19.5L20 19.5L20 24.5L12 24.5Z",
    ],
  },
  {
    id: "smile",
    name: "Smile",
    paths: [
      "M16 4C22.6 4 28 9.4 28 16C28 22.6 22.6 28 16 28C9.4 28 4 22.6 4 16C4 9.4 9.4 4 16 4Z",
      "M11.5 12.5L11.6 12.6M20.4 12.5L20.5 12.6",
      "M10.5 18.5C12 21.5 14 22.5 16 22.5C18 22.5 20 21.5 21.5 18.5",
    ],
  },
  {
    id: "photo-squares",
    name: "Photos",
    paths: ["M5 3L27 3L27 10.5L5 10.5ZM5 12.3L27 12.3L27 19.7L5 19.7ZM5 21.5L27 21.5L27 29L5 29Z"],
    solid: [0],
  },
  {
    id: "panel",
    name: "Panel",
    paths: ["M0 0L32 0L32 32L0 32Z"],
    solid: [0],
  },
  {
    id: "oval-fill",
    name: "Oval",
    paths: ["M16 0C24.8 0 32 7.2 32 16C32 24.8 24.8 32 16 32C7.2 32 0 24.8 0 16C0 7.2 7.2 0 16 0Z"],
    solid: [0],
  },
  {
    id: "photo",
    name: "Snapshot",
    paths: ["M3 3L29 3L29 29L3 29Z"],
    solid: [0],
  },
  {
    id: "shine",
    name: "Shine",
    paths: ["M2 22L14 2L21 2L9 22L2 30ZM13 30L25 10L30 10L30 14L20 30Z"],
    solid: [0],
  },
  {
    id: "steps",
    name: "Steps",
    paths: [
      "M4 5L28 5",
      "M4 10L9.5 10L9.5 15.5L4 15.5ZM4 17.5L9.5 17.5L9.5 23L4 23ZM4 25L9.5 25L9.5 30.5L4 30.5Z",
      "M12.5 12.8L28 12.8M12.5 20.3L28 20.3M12.5 27.8L25 27.8",
    ],
  },
  {
    id: "handle",
    name: "Handle",
    paths: ["M12 4L20 4L20 28L12 28Z", "M16 9L16 17M14 13L18 13", "M14.5 22.5L17.5 22.5"],
  },
  {
    id: "browser",
    name: "Window",
    paths: [
      "M5 4L27 4C28.1 4 29 4.9 29 6L29 26C29 27.1 28.1 28 27 28L5 28C3.9 28 3 27.1 3 26L3 6C3 4.9 3.9 4 5 4Z",
      "M3 9.5L29 9.5",
      "M6 6.8L6.1 6.9M8.6 6.8L8.7 6.9M11.2 6.8L11.3 6.9",
      "M14 6.8L26 6.8",
    ],
  },
  {
    id: "bar",
    name: "Bar",
    paths: ["M5 12L27 12C29.2 12 31 13.8 31 16C31 18.2 29.2 20 27 20L5 20C2.8 20 1 18.2 1 16C1 13.8 2.8 12 5 12Z"],
    solid: [0],
  },
  {
    id: "heart-fill",
    name: "Heart, filled",
    paths: ["M16 26.6C11.2 23.1 5.3 19 5.2 12.7C5.1 9.2 7.6 6.6 10.7 6.6C13.1 6.6 14.8 8 16 10.1C17.2 8 18.9 6.6 21.3 6.6C24.4 6.6 26.9 9.2 26.8 12.7C26.7 19 20.8 23.1 16 26.6Z"],
    solid: [0],
  },
  {
    id: "ring",
    name: "Ring",
    paths: ["M16 6C21.5 6 26 10.5 26 16C26 21.5 21.5 26 16 26C10.5 26 6 21.5 6 16C6 10.5 10.5 6 16 6Z"],
  },
  {
    id: "keypad",
    name: "Keypad",
    paths: [
      "M2 1L10 1L10 7L2 7ZM12 1L20 1L20 7L12 7ZM22 1L30 1L30 7L22 7ZM2 9L10 9L10 15L2 15ZM12 9L20 9L20 15L12 15ZM22 9L30 9L30 15L22 15ZM2 17L10 17L10 23L2 23ZM12 17L20 17L20 23L12 23ZM22 17L30 17L30 23L22 23ZM2 25L10 25L10 31L2 31ZM12 25L20 25L20 31L12 31ZM22 25L30 25L30 31L22 31Z",
    ],
    solid: [0],
  },
  {
    id: "slider",
    name: "Slider",
    paths: ["M2 16L30 16", "M13 12L19 12L19 20L13 20Z"],
    solid: [1],
  },
] as const;
