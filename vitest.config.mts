import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vitest/config";

/** Next.js turns `import img from "x.jpg"` into an object with size and blur data; mimic that. */
function staticImages(): Plugin {
  return {
    name: "next-static-images",
    enforce: "pre",
    load(id) {
      const match = /([^/\\]+\.(?:jpe?g|png|webp|avif))$/.exec(id.split("?")[0]);
      if (!match) return null;
      return `export default { src: "/${match[1]}", width: 2000, height: 1941, blurDataURL: "data:image/png;base64,iVBORw0KGgo=" };`;
    },
  };
}

export default defineConfig({
  plugins: [staticImages(), react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // The crafting zone tests click through whole flows in jsdom; on a busy machine they run past 5 s.
    testTimeout: 15_000,
  },
});
