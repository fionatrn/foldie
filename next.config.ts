import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Docker image runs .next/standalone/server.js on its own, without node_modules (see Dockerfile).
  output: "standalone",
  // Designs used to live on their template, at /craft/<template>; they are kept among the designs now.
  redirects() {
    return [
      { source: "/craft/:slug", destination: "/designs", permanent: true },
      { source: "/craft/:slug/print", destination: "/designs", permanent: true },
    ];
  },
  /* config options here */
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
