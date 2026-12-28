import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { keepStatic } from "./keepStatic.mjs";

const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2026, 11, 1);

let root: string;
let served: string;
let releases = 0;

/** A release as its image ships it: only its own files. */
function release(files: Record<string, string>) {
  const dir = join(root, `release-${releases++}`);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "keep-static-"));
  served = join(root, "served");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("keepStatic", () => {
  it("still serves the files of the release before", () => {
    keepStatic({ shipped: release({ "chunks/old.css": "old" }), served, now: START });
    keepStatic({ shipped: release({ "chunks/new.css": "new" }), served, now: START + DAY });

    expect(readFileSync(join(served, "chunks/old.css"), "utf8")).toBe("old");
    expect(readFileSync(join(served, "chunks/new.css"), "utf8")).toBe("new");
  });

  it("removes files 30 days after their release was replaced, however long it had run", () => {
    keepStatic({ shipped: release({ "old.css": "old" }), served, now: START });
    keepStatic({ shipped: release({ "new.css": "new" }), served, now: START + 60 * DAY });
    expect(existsSync(join(served, "old.css"))).toBe(true);

    const newest = release({ "newest.css": "newest" });
    keepStatic({ shipped: newest, served, now: START + 89 * DAY });
    expect(existsSync(join(served, "old.css"))).toBe(true);

    keepStatic({ shipped: newest, served, now: START + 91 * DAY });
    expect(existsSync(join(served, "old.css"))).toBe(false);
    expect(existsSync(join(served, "new.css"))).toBe(true);
  });

  it("never removes a file of the running release, even one it shares with an old release", () => {
    const shipped = release({ "shared.css": "shared" });
    keepStatic({ shipped, served, now: START });
    keepStatic({ shipped, served, now: START + 400 * DAY });

    expect(existsSync(join(served, "shared.css"))).toBe(true);
  });
});
