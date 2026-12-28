// Runs before the server starts (see Dockerfile). A tab opened before a deploy asks for the CSS and JS files of its
// own release, whose names the new release no longer has; so the served folder outlives the container, and each release
// adds its files to those of the releases before.
import { cpSync, existsSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const KEEP_DAYS = 30;
/** Lists the files of the release that ran last, so its files start to age only once it is replaced. */
const RUNNING = ".running-release.json";

const filesIn = (dir) =>
  readdirSync(dir, { recursive: true }).filter((file) => statSync(join(dir, file)).isFile());

/**
 * Adds the shipped files to the served ones, and removes those whose release was replaced over 30 days ago.
 * @param {{ shipped: string, served: string, now?: number }} options
 */
export function keepStatic({ shipped, served, now = Date.now() }) {
  const running = filesIn(shipped);
  cpSync(shipped, served, { recursive: true });

  const list = join(served, RUNNING);
  const last = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : [];
  for (const file of [...last, ...running]) {
    if (existsSync(join(served, file))) utimesSync(join(served, file), now / 1000, now / 1000);
  }
  // From here on the running release is known, whatever happens to the old files.
  writeFileSync(`${list}.new`, JSON.stringify(running));
  renameSync(`${list}.new`, list);

  const oldest = now - KEEP_DAYS * 24 * 60 * 60 * 1000;
  for (const file of filesIn(served)) {
    if (file !== RUNNING && statSync(join(served, file)).mtimeMs < oldest) rmSync(join(served, file));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [shipped, served] = process.argv.slice(2);
  try {
    keepStatic({ shipped, served });
  } catch (error) {
    // Old tabs are not worth an outage: the server still starts.
    console.error("Could not keep the static files of earlier releases:", error);
  }
}
