import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readImage } from "./design";

/** A browser whose pictures are `w` × `h` with one pixel of `alpha`, and which writes the picture types in `writes`. */
function browser({ w = 1000, h = 500, alpha = 255, writes = ["image/jpeg", "image/png", "image/webp"], bytesPerPixel = 0.1 } = {}) {
  vi.stubGlobal("Image", class {
    src = "";
    naturalWidth = w;
    naturalHeight = h;
    decode = async () => {};
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage() {},
    getImageData: () => ({ data: new Uint8ClampedArray([10, 20, 30, 255, 0, 0, 0, alpha]) }),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(function (this: HTMLCanvasElement, type = "image/png") {
    // As browsers do: a type they can't write comes out as a PNG.
    return `data:${writes.includes(type) ? type : "image/png"};base64,${"A".repeat(this.width * this.height * bytesPerPixel)}`;
  });
}

const picture = () => new File(["x"], "picture", { type: "image/png" });
const typeOf = (url: string) => url.slice("data:".length, url.indexOf(";"));

beforeEach(() => {
  URL.createObjectURL = () => "blob:picture";
  URL.revokeObjectURL = () => {};
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("readImage", () => {
  it("keeps a see-through picture see-through", async () => {
    browser({ alpha: 0 });
    expect(typeOf(await readImage(picture()))).toBe("image/webp");
  });

  it("keeps a picture with nothing see-through small, as a JPEG", async () => {
    browser();
    expect(typeOf(await readImage(picture()))).toBe("image/jpeg");
  });

  it("makes a see-through picture smaller where the browser can only write it as a large PNG", async () => {
    browser({ w: 1100, h: 1100, alpha: 0, writes: ["image/jpeg", "image/png"], bytesPerPixel: 2 });
    const read = await readImage(picture());
    expect(typeOf(read)).toBe("image/png");
    expect(read.length).toBeLessThan(1_000_000);
  });
});
